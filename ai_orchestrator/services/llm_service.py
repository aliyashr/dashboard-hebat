import json
import re
import urllib.request
import urllib.error
from typing import Dict, Any, List, Optional
from config import settings
from schemas import (
    AIReasoningOutput, 
    ActionPlan, 
    ActionItem, 
    RegulatoryCitation, 
    IntentClassification,
    IntentType,
    QueryRequest, 
    DynamicContextData,
    ParsedQueryParameters
)

SYSTEM_PROMPT_TEMPLATE = """Anda adalah ASRI (Asisten Riset Indonesia), AI Strategic Advisor Ditjen Risbang (Kemdiktisaintek) & LPDP.

PANDUAN UTAMA:
1. Jawab langsung ke inti pertanyaan (to-the-point) dengan Bahasa Indonesia formal, komunikatif, dan markdown rapi (**teks**).
2. Jangan mengulang kalimat perkenalan diri. Jangan gunakan istilah internal sistem (seperti pgvector, RAG, vector DB).
3. Gunakan data yang tersedia di KONTEKS. Jika informasi tidak ada di konteks, sampaikan terus terang dengan sopan tanpa berhalusinasi.
4. FLEKSIBILITAS ISTILAH: Pengguna sering menyebut kegiatan riset/proposal sebagai "program", "riset", "penelitian", atau "proposal" (misal: "Jelaskan program Kapsul Minyak Ikan Sidat...").
   Jika topik/judul yang ditanyakan cocok dengan data pada "### DATA PROPOSAL KEGIATAN TERKAIT", JANGAN PERNAH MENGATAKAN "tidak ada program terdaftar"!
   Jelaskan secara langsung bahwa kegiatan tersebut adalah riset/proposal strategis di bawah program induknya, lalu paparkan secara rinci:
   - Ketua Peneliti & Perguruan Tinggi
   - Program Induk & Direktorat pengampu
   - Alokasi Dana yang disetujui & Tahap saat ini
   - Deskripsi / Abstrak riset dan target keluarannya (paten/hilirisasi)
5. Jika pengguna menanyakan daftar proposal dalam suatu program, sebutkan proposal-proposal yang terdata beserta peneliti, institusi, dan alokasi dananya.
6. Jika pengguna menanyakan program strategis secara umum (seperti program pangan, alat medis, sdm, dll.), jelaskan deskripsi program, pagu, fase, tahap, dan direktorat pengampunya.
7. Sebutkan sumber pendanaan (DAPT, DAPL, APBN) bila relevan dan soroti kepatuhan SOP / mitigasi risiko.
8. Jika pertanyaan di luar domain (resep makanan, cuaca, game): sampaikan dengan sopan bahwa Anda fokus mendampingi riset Risbang.

FORMAT JSON (WAJIB RETURN HANYA VALID JSON):
{
  "conversational_answer": "Penjelasan lengkap, jelas, dan solutif langsung menjawab pertanyaan user dengan format markdown (**teks**).",
  "summary_headline": "Ringkasan inti jawaban dalam 1 kalimat padat.",
  "status_and_timeline": "Status singkat bila ada.",
  "regulatory_citations": [],
  "problem_identification": [],
  "root_cause_analysis": [],
  "compliance_analysis": [],
  "action_plan": {
    "quick_wins": [],
    "administrative": [],
    "escalation": []
  },
  "has_attachments": false
}"""

class LLMReasoningService:
    """
    Service untuk memanggil model Qwen (via Ollama) dan memvalidasi output JSON terstruktur.
    Dilengkapi Contextual Heuristic Reasoning Engine yang cerdas dan komunikatif.
    """

    @classmethod
    def run_reasoning(
        cls, 
        req: QueryRequest,
        classification: IntentClassification,
        context_prompt: str,
        retrieved_regulations: List[Dict[str, Any]],
        context_data: DynamicContextData
    ) -> AIReasoningOutput:
        
        user_prompt = f"Pertanyaan/Instruksi Pengguna: \"{req.query}\"\n\n{context_prompt}"

        # 1. Coba panggil model Ollama (Qwen) secara lokal
        raw_llm_response = cls._call_ollama(user_prompt)

        # 2. Parse & Validasi JSON Output
        if raw_llm_response:
            parsed_output = cls._parse_and_validate_json(raw_llm_response)
            if parsed_output and parsed_output.conversational_answer:
                # Bersihkan jika ada istilah teknis yang tidak sengaja muncul
                parsed_output.conversational_answer = cls._clean_technical_jargon(parsed_output.conversational_answer)
                parsed_output.formatted_for_widget = cls._build_widget_payload(parsed_output)
                return parsed_output

        # 3. Fallback Heuristic Generator jika Ollama timeout / offline
        print(">>> Menjalankan Contextual Dynamic Reasoning Engine...")
        fallback_output = cls._generate_heuristic_reasoning(req, classification, retrieved_regulations, context_data)
        fallback_output.formatted_for_widget = cls._build_widget_payload(fallback_output)
        return fallback_output

    @classmethod
    def _call_ollama(cls, prompt: str) -> Optional[str]:
        """Panggil API Ollama dengan opsi context, token limit, dan timeout yang optimal."""
        url = f"{settings.OLLAMA_BASE_URL}/api/generate"
        payload = {
            "model": settings.OLLAMA_MODEL,
            "system": SYSTEM_PROMPT_TEMPLATE,
            "prompt": prompt,
            "stream": False,
            "think": False,
            "format": "json",
            "options": {
                "num_ctx": 2048,
                "num_predict": 350,
                "temperature": 0.2,
                "top_p": 0.85,
            }
        }
        
        data_bytes = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            url, 
            data=data_bytes, 
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        
        try:
            with urllib.request.urlopen(req, timeout=110) as response:
                result = json.loads(response.read().decode("utf-8"))
                return result.get("response")
        except Exception as e:
            print(f">>> Ollama notice ({settings.OLLAMA_BASE_URL} / {settings.OLLAMA_MODEL}): {e}")
            return None

    @classmethod
    def _clean_technical_jargon(cls, text: str) -> str:
        """Menghapus istilah teknis database/sistem internal agar tidak membingungkan pengguna."""
        patterns = [
            r"\(pgvector\s*RAG\)",
            r"\(pgvector\)",
            r"pgvector\s*RAG",
            r"pgvector",
            r"Vector\s*DB",
            r"Vector\s*Database",
            r"Cosine\s*Similarity",
            r"RAG\s*pipeline",
        ]
        cleaned = text
        for p in patterns:
            cleaned = re.sub(p, "penelusuran regulasi nasional", cleaned, flags=re.IGNORECASE)
        return cleaned

    @classmethod
    def _parse_and_validate_json(cls, raw_text: str) -> Optional[AIReasoningOutput]:
        """Ekstraksi dan validasi respons LLM dengan penanganan think tokens dan markdown fallback."""
        try:
            if not raw_text or not raw_text.strip():
                return None

            # 1. Bersihkan tag <think>...</think> jika ada
            cleaned = re.sub(r"<think>.*?</think>", "", raw_text, flags=re.DOTALL).strip()
            if not cleaned:
                return None

            # 2. Coba ekstrak blok JSON ```json ... ```
            json_text = cleaned
            json_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, flags=re.DOTALL)
            if json_match:
                json_text = json_match.group(1).strip()
            elif json_text.startswith("```json"):
                json_text = json_text[7:]
            elif json_text.startswith("```"):
                json_text = json_text[3:]
            if json_text.endswith("```"):
                json_text = json_text[:-3]
            json_text = json_text.strip()

            # 3. Coba parse JSON terstruktur
            try:
                parsed_dict = json.loads(json_text)
                if isinstance(parsed_dict, dict):
                    if "conversational_answer" in parsed_dict and parsed_dict["conversational_answer"]:
                        return AIReasoningOutput.model_validate(parsed_dict)
                    elif "answer" in parsed_dict and parsed_dict["answer"]:
                        return AIReasoningOutput(
                            conversational_answer=parsed_dict["answer"],
                            summary_headline="Tanggapan Asisten Riset Indonesia (ASRI)",
                            status_and_timeline="",
                            problem_identification=[],
                            root_cause_analysis=[],
                            compliance_analysis=[],
                            regulatory_citations=[],
                            action_plan=ActionPlan(),
                            has_attachments=False
                        )
            except Exception:
                pass

            # 3b. Regex Rescue jika JSON terpotong di bagian akhir (misal mencapai batas token num_predict)
            ans_m = re.search(r'"conversational_answer"\s*:\s*"((?:[^"\\]|\\.)*)"', json_text, flags=re.DOTALL)
            head_m = re.search(r'"summary_headline"\s*:\s*"((?:[^"\\]|\\.)*)"', json_text, flags=re.DOTALL)
            if ans_m:
                try:
                    ans_text = ans_m.group(1).encode("utf-8").decode("unicode_escape", errors="ignore")
                except Exception:
                    ans_text = ans_m.group(1)
                head_text = "Tanggapan Asisten Riset Indonesia (ASRI)"
                if head_m:
                    try:
                        head_text = head_m.group(1).encode("utf-8").decode("unicode_escape", errors="ignore")
                    except Exception:
                        head_text = head_m.group(1)

                if len(ans_text.strip()) > 10:
                    return AIReasoningOutput(
                        conversational_answer=ans_text.strip(),
                        summary_headline=head_text.strip(),
                        status_and_timeline="",
                        problem_identification=[],
                        root_cause_analysis=[],
                        compliance_analysis=[],
                        regulatory_citations=[],
                        action_plan=ActionPlan(),
                        has_attachments=False
                    )

            # 4. Fallback Cerdas: Jika LLM menghasilkan jawaban teks natural bermakna (bukan JSON murni),
            # langsung gunakan teks tersebut sebagai jawaban agar tidak hilang digantikan template statis!
            if len(cleaned) > 20 and not cleaned.startswith("{"):
                return AIReasoningOutput(
                    conversational_answer=cleaned,
                    summary_headline="Tanggapan Asisten Riset Indonesia (ASRI)",
                    status_and_timeline="",
                    problem_identification=[],
                    root_cause_analysis=[],
                    compliance_analysis=[],
                    regulatory_citations=[],
                    action_plan=ActionPlan(),
                    has_attachments=False
                )
        except Exception as err:
            print(f">>> JSON Parsing Warning: {err}")
        return None

    @classmethod
    def _generate_heuristic_reasoning(
        cls, 
        req: QueryRequest,
        classification: IntentClassification,
        retrieved_regulations: List[Dict[str, Any]],
        context_data: DynamicContextData
    ) -> AIReasoningOutput:
        """
        Mesin reasoning kontekstual: Menjawab secara cerdas, spesifik per program, luwes, dan solutif.
        """
        query_lower = req.query.lower().strip()
        stats = context_data.stats
        overdue_stages = [s for s in context_data.schedules if s.get("is_overdue")]
        programs = context_data.programs
        schedules = context_data.schedules
        proposals = context_data.proposals

        parsed = classification.parsed_params or ParsedQueryParameters()

        # =====================================================================
        # 1.A JIKA QUERY MENANYAKAN DIREKTORAT SPESIFIK (DPPM, DBTPP, DHK)
        # =====================================================================
        if parsed.target_directorate:
            target_dir = parsed.target_directorate.upper()
            dir_names = {
                "DPPM": "Direktorat Penelitian dan Pengabdian kepada Masyarakat (DPPM)",
                "DBTPP": "Direktorat Bina Talenta dan Peneliti Pemula (DBTPP)",
                "DHK": "Direktorat Hilirisasi dan Komersialisasi (DHK)"
            }
            dir_full_name = dir_names.get(target_dir, f"Direktorat {target_dir}")

            # Filter program sesuai direktorat dari konteks database
            dir_programs = [p for p in programs if p.get("direktorat", "").upper() == target_dir] or programs
            dir_pagu_total = sum(p.get("pagu") or 0 for p in dir_programs)
            dir_pagu_str = f"Rp {dir_pagu_total:,.0f}".replace(",", ".") if dir_pagu_total > 0 else "Alokasi per proposal kegiatan"

            prog_items = []
            for idx, dp in enumerate(dir_programs, 1):
                p_pagu = f"Rp {dp.get('pagu', 0):,.0f}".replace(",", ".") if dp.get('pagu') else "Sesuai proposal"
                prog_items.append(
                    f"{idx}. **{dp.get('name')}** (TA {dp.get('tahunAnggaran', 2026)})\n"
                    f"   • **Fase & Tahap**: Fase **{dp.get('fase')}** — Tahap *{dp.get('current_stage_name', '-')}* (Urutan ke-{dp.get('current_stage_order', '-')})\n"
                    f"   • **Pagu Anggaran**: {p_pagu} | Sumber Dana: **{dp.get('sumberDana', 'DAPL/BOPTN')}**\n"
                    f"   • **Fokus**: {dp.get('deskripsi') or '-'}"
                )

            # Cek kendala SLA pada direktorat ini
            dir_overdue = [s for s in schedules if s.get("direktorat", "").upper() == target_dir and s.get("is_overdue")]
            overdue_note = ""
            if dir_overdue:
                overdue_note = f"\n\n⚠️ **Catatan Kendala/SLA:** Terpantau **{len(dir_overdue)} tahapan** yang memerlukan percepatan penyelesaian berkas pada program {target_dir}."
            else:
                overdue_note = "\n\n⏱️ **Status Linimasa:** Seluruh tahapan aktif program pada direktorat ini terpantau berjalan sesuai target jadwal."

            conversational_answer = (
                f"Berikut adalah daftar dan status **Program Strategis yang dianggarkan pada {dir_full_name}**:\n\n"
                f"Tercatat sebanyak **{len(dir_programs)} Program Strategis** aktif dengan rincian sebagai berikut:\n\n"
                + "\n\n".join(prog_items)
                + overdue_note
                + "\n\nSilakan sebutkan salah satu nama program di atas jika Anda ingin meninjau analisis mendalam, rincian proposal, atau kendala spesifiknya!"
            )

            problem_id = [
                f"Program '{s.get('program_name')}': Tahap {s.get('stage_order')} ({s.get('stage_name')}) terlambat {s.get('overdue_days')} hari."
                for s in dir_overdue[:3]
            ] if dir_overdue else []

            return AIReasoningOutput(
                conversational_answer=conversational_answer,
                summary_headline=f"Daftar {len(dir_programs)} Program Strategis pada {target_dir} (Total Pagu: {dir_pagu_str}).",
                status_and_timeline=f"{target_dir}: {len(dir_programs)} Program Aktif • {len(dir_overdue)} Tahapan Perlu Perhatian",
                problem_identification=problem_id,
                root_cause_analysis=["Verifikasi berkas kelayakan teknis dan reviu substansi sedang berlangsung."] if dir_overdue else [],
                compliance_analysis=[f"Pengelolaan anggaran program pada {target_dir} wajib memenuhi kaidah akuntabilitas keuangan negara."],
                regulatory_citations=[
                    RegulatoryCitation(
                        regulation_name="UU No. 11 Tahun 2019 tentang Sisnas Iptek",
                        article="Pasal 60–62 (Tata Kelola Pendanaan Riset)",
                        relevance_summary="Landasan tata kelola pengalokasian dan pertanggungjawaban anggaran riset nasional.",
                        exact_quote="Pemerintah Pusat mengalokasikan dana penelitian dan pengabdian masyarakat secara berkelanjutan untuk mendukung prioritas pembangunan nasional."
                    )
                ],
                action_plan=ActionPlan(
                    quick_wins=[
                        ActionItem(
                            title=f"Monitoring Tahap Berjalan {target_dir}",
                            description="Lakukan rekapitulasi progres mingguan untuk mempercepat penyelesaian tahapan yang mendekati SLA.",
                            responsible_party=f"Tim PIC {target_dir}",
                            priority="TINGGI"
                        )
                    ],
                    administrative=[],
                    escalation=[]
                ),
                has_attachments=True
            )

        # =====================================================================
        # 1.B CEK PERTANYAAN SPESIFIK TENTANG PROGRAM STRATEGIS
        # =====================================================================
        matched_program = None
        for p in programs:
            p_name = p.get("name", "").lower()
            if parsed.target_program_keyword and parsed.target_program_keyword.lower() in p_name:
                matched_program = p
                break
            elif p_name in query_lower:
                matched_program = p
                break
            elif "asean" in query_lower and "asean" in p_name:
                matched_program = p
                break
            elif any(w in query_lower for w in ["pangan", "teknologi pangan"]) and "pangan" in p_name:
                matched_program = p
                break
            elif any(w in query_lower for w in ["sdm", "peneliti unggulan"]) and "sdm" in p_name:
                matched_program = p
                break
            elif any(w in query_lower for w in ["alat medis", "farmasi", "medis"]) and ("medis" in p_name or "farmasi" in p_name):
                matched_program = p
                break
            elif "kdmp" in query_lower and "kdmp" in p_name:
                matched_program = p
                break
            elif any(w in query_lower for w in ["hilirisasi produk", "hilirisasi"]) and "hilirisasi" in p_name:
                matched_program = p
                break

        if matched_program:
            prog_name = matched_program.get("name")
            prog_dir = matched_program.get("direktorat", "-")
            prog_fase = matched_program.get("fase", "BERJALAN")
            prog_stage = matched_program.get("current_stage_name", "Tahap Berjalan")
            prog_stage_order = matched_program.get("current_stage_order", "-")
            prog_year = matched_program.get("tahunAnggaran", 2026)
            prog_dana = matched_program.get("sumberDana", "DAPL/BOPTN")
            prog_desc = matched_program.get("deskripsi") or "Program strategis riset nasional Ditjen Risbang."
            prog_pagu = f"Rp {matched_program.get('pagu', 0):,.0f}".replace(",", ".") if matched_program.get('pagu') else "Disesuaikan alokasi proposal"

            # Filter jadwal & proposal khusus program ini
            prog_schedules = [s for s in schedules if s.get("program_name") == prog_name]
            prog_overdue = [s for s in prog_schedules if s.get("is_overdue")]
            prog_props = [pr for pr in proposals if pr.get("program_name") == prog_name]

            # Analisis status pelaksanaan (apakah penelitian sudah jalan?)
            if prog_fase == "SELESAI":
                status_pelaksanaan = "Program ini telah **SELESAI** secara keseluruhan dan seluruh luaran penelitian telah dilaporkan."
            elif "pelaksanaan" in prog_stage.lower() or "monev" in prog_stage.lower() or (isinstance(prog_stage_order, int) and prog_stage_order >= 14):
                status_pelaksanaan = f"Penelitian pada program ini **SUDAH BERJALAN** di lapangan dan saat ini berada pada tahap **{prog_stage}**."
            else:
                status_pelaksanaan = (
                    f"Secara operasional program induk, penelitian saat ini **BELUM MEMASUKI TAHAP RISET LAPANGAN PENUH**, "
                    f"melainkan sedang aktif berada pada **Tahap {prog_stage_order}: {prog_stage}** (menuju penetapan SK penerima dan pencairan dana)."
                )

            # Susun daftar proposal penelitian terdaftar
            proposal_text = ""
            if prog_props:
                prop_lines = []
                for idx, pr in enumerate(prog_props[:3], 1):
                    dana_str = f"Rp {pr.get('dana_disetujui', 0):,.0f}".replace(",", ".")
                    prop_lines.append(f"{idx}. **{pr.get('judulRiset')}** — *{pr.get('namaPeneliti')}* ({pr.get('nama_institusi', 'PT')}) | Alokasi: {dana_str} [Tahap: {pr.get('current_stage_name', '-')}]")
                proposal_text = "\n\n📋 **Daftar Penelitian / Proposal Terpilih:**\n" + "\n".join(prop_lines)
                if len(prog_props) > 3:
                    proposal_text += f"\n*(Tercatat total **{len(prog_props)} proposal penelitian** yang disetujui di bawah program ini)*"

            # Status SLA Keterlambatan (Fokus pada tahap aktif atau kendala paling mendesak)
            prog_active_overdue = [
                s for s in prog_overdue 
                if (isinstance(prog_stage_order, int) and s.get("stage_order") <= prog_stage_order) or s.get("stage_name") == prog_stage
            ] or prog_overdue[:2]

            sla_text = ""
            if prog_active_overdue:
                overdue_details = [f"Tahap {s.get('stage_order')} ({s.get('stage_name')}) terlambat **{s.get('overdue_days')} hari**" for s in prog_active_overdue]
                sla_text = f"\n\n⚠️ **Catatan SLA / Kendala:** Terpantau keterlambatan pada {', '.join(overdue_details)}."
            else:
                sla_text = "\n\n⏱️ **Status Linimasa:** Tahap aktif yang tercatat saat ini masih berjalan sesuai target jadwal."

            conversational_answer = (
                f"Berikut adalah penjelasan detail mengenai **{prog_name}**:\n\n"
                f"• **Pengelola & Sumber Dana**: Direktorat **{prog_dir}** | Sumber Dana: **{prog_dana}** (TA {prog_year})\n"
                f"• **Fokus & Deskripsi**: {prog_desc}\n"
                f"• **Fase & Tahap Saat Ini**: Fase **{prog_fase}**, Tahap **{prog_stage}** (Urutan ke-{prog_stage_order})\n"
                f"• **Status Pelaksanaan Riset**: {status_pelaksanaan}"
                f"{proposal_text}"
                f"{sla_text}"
            )

            problem_id = [
                f"Tahap {s.get('stage_order')}: {s.get('stage_name')} mengalami keterlambatan {s.get('overdue_days')} hari dari target."
                for s in prog_overdue
            ] if prog_overdue else []

            citations = [
                RegulatoryCitation(
                    regulation_name="UU No. 11 Tahun 2019 tentang Sisnas Iptek",
                    article="Pasal 74–77 (Tata Kelola Kerja Sama Riset & Perizinan)",
                    relevance_summary="Landasan tata kelola pelaksanaan riset internasional, kolaborasi riset, dan akuntabilitas keluaran.",
                    exact_quote="Pemerintah Pusat dan Pemerintah Daerah dapat memfasilitasi dan mendanai penelitian strategis yang mendukung keunggulan nasional dan daya saing global."
                )
            ]

            action_items = []
            if prog_overdue:
                action_items.append(ActionItem(
                    title=f"Akselerasi Verifikasi Berkas Tahap {prog_stage_order}",
                    description=f"Segera selesaikan review dokumen dan koordinasikan percepatan penetapan SK dengan PMO.",
                    responsible_party=f"PIC Program {prog_dir} & Tim Teknis",
                    priority="TINGGI"
                ))
            else:
                action_items.append(ActionItem(
                    title="Monitoring Penyaluran Dana & Pelaksanaan",
                    description="Pantau pencairan dana dan kepatuhan penyampaian laporan kemajuan riset secara berkala.",
                    responsible_party=f"Pengelola Program {prog_dir}",
                    priority="SEDANG"
                ))

            return AIReasoningOutput(
                conversational_answer=conversational_answer,
                summary_headline=f"Detail Program: {prog_name} (Fase: {prog_fase}, Tahap: {prog_stage}).",
                status_and_timeline=f"Fase {prog_fase} • Tahap {prog_stage_order}: {prog_stage} • {len(prog_props)} Proposal Aktif",
                problem_identification=problem_id,
                root_cause_analysis=["Verifikasi berkas substansi dan dokumen kelayakan pendanaan sedang berjalan."] if prog_overdue else [],
                compliance_analysis=["Pelaksanaan program dan tata kelola pendanaan wajib sesuai petunjuk teknis Ditjen Risbang."],
                regulatory_citations=citations,
                action_plan=ActionPlan(quick_wins=action_items, administrative=[], escalation=[]),
                has_attachments=True
            )

        # =====================================================================
        # 1.C CEK PERTANYAAN TENTANG PROPOSAL / PENELITIAN / RISET SPESIFIK
        # =====================================================================
        matched_proposal = None
        if proposals:
            # 1. Cek kecocokan via target_proposal_keyword
            if parsed.target_proposal_keyword:
                kw = parsed.target_proposal_keyword.lower()
                for pr in proposals:
                    pr_title = (pr.get("judulRiset") or "").lower()
                    pr_author = (pr.get("namaPeneliti") or "").lower()
                    pr_abs = (pr.get("abstrak") or "").lower()
                    if kw in pr_title or kw in pr_author or kw in pr_abs:
                        matched_proposal = pr
                        break
            
            # 2. Cek kemiripan kata kunci judul pada query
            if not matched_proposal:
                for pr in proposals:
                    pr_title = (pr.get("judulRiset") or "").lower()
                    words = [w for w in pr_title.split() if len(w) > 3]
                    matching_words = [w for w in words if w in query_lower]
                    if len(matching_words) >= 2:
                        matched_proposal = pr
                        break
            
            # 3. Jika hanya ada 1 proposal terfilter di context, atau kueri menyebut nama peneliti / komoditas
            if not matched_proposal and len(proposals) == 1:
                matched_proposal = proposals[0]

        if matched_proposal:
            p_title = matched_proposal.get("judulRiset")
            p_author = matched_proposal.get("namaPeneliti")
            p_inst = matched_proposal.get("nama_institusi", "Perguruan Tinggi")
            p_prog = matched_proposal.get("program_name")
            p_dir = matched_proposal.get("direktorat", "-")
            p_dana = f"Rp {matched_proposal.get('dana_disetujui', 0):,.0f}".replace(",", ".")
            p_stage = matched_proposal.get("current_stage_name", "Pencairan / Pelaksanaan")
            p_abstract = matched_proposal.get("abstrak") or "Riset terdaftar dalam sistem monitoring Ditjen Risbang."

            conversational_answer = (
                f"Berikut adalah penjelasan rincian mengenai riset/proposal **{p_title}**:\n\n"
                f"• **Ketua Peneliti**: **{p_author}** ({p_inst})\n"
                f"• **Program Induk & Direktorat**: Berada di bawah naungan **{p_prog}** (Direktorat **{p_dir}**)\n"
                f"• **Alokasi Dana Disetujui**: **{p_dana}**\n"
                f"• **Tahap Berjalan Saat Ini**: Tahap **{p_stage}**\n\n"
                f"📝 **Deskripsi & Ringkasan Abstrak:**\n"
                f"> \"{p_abstract}\"\n\n"
                f"Riset ini telah disetujui pendanaannya dan sedang aktif dipantau pemenuhan luaran wajib serta realisasi tahapannya."
            )

            return AIReasoningOutput(
                conversational_answer=conversational_answer,
                summary_headline=f"Detail Riset: {p_title} — {p_author} ({p_inst}).",
                status_and_timeline=f"Program: {p_prog} • Tahap: {p_stage} • Dana: {p_dana}",
                problem_identification=[],
                root_cause_analysis=[],
                compliance_analysis=[
                    "Pelaksanaan penelitian dan pertanggungjawaban dana wajib memenuhi Standar Biaya Masukan (SBM) serta target luaran yang disepakati."
                ],
                regulatory_citations=[
                    RegulatoryCitation(
                        regulation_name="UU No. 11 Tahun 2019 tentang Sisnas Iptek",
                        article="Pasal 60–62 (Akuntabilitas Pendanaan Riset)",
                        relevance_summary="Kewajiban pelaporan berkala dan akuntabilitas luaran bagi periset penerima pendanaan.",
                        exact_quote="Penerima pendanaan riset wajib menyampaikan laporan hasil kegiatan dan bertanggung jawab atas pemenuhan luaran yang disepakati."
                    )
                ],
                action_plan=ActionPlan(
                    quick_wins=[
                        ActionItem(
                            title=f"Monitoring Tahap {p_stage}",
                            description="Pastikan unggah berkas kemajuan atau laporan luaran telah diselesaikan sesuai tenggat waktu.",
                            responsible_party=f"Tim Peneliti ({p_author}) & PMO {p_dir}",
                            priority="SEDANG"
                        )
                    ],
                    administrative=[],
                    escalation=[]
                ),
                has_attachments=True
            )

        # 1.D JIKA QUERY MENANYAKAN DAFTAR PROPOSAL SECARA UMUM
        if proposals and any(w in query_lower for w in ["proposal", "daftar riset", "penelitian", "judul riset", "siapa penelitinya"]):
            prop_lines = []
            for idx, pr in enumerate(proposals[:6], 1):
                d_str = f"Rp {pr.get('dana_disetujui', 0):,.0f}".replace(",", ".")
                prop_lines.append(f"{idx}. **{pr.get('judulRiset')}** — *{pr.get('namaPeneliti')}* ({pr.get('nama_institusi', 'PT')}) | Dana: {d_str} [Tahap: {pr.get('current_stage_name', '-')}]")
            
            conversational_answer = (
                f"Berikut adalah daftar kegiatan riset / proposal yang terpantau pada sistem:\n\n"
                + "\n".join(prop_lines) +
                f"\n\n*(Menampilkan {len(proposals[:6])} proposal terpilih)*\n\n"
                "Silakan sebutkan salah satu judul riset di atas jika Anda ingin melihat deskripsi atau abstrak lengkapnya!"
            )
            return AIReasoningOutput(
                conversational_answer=conversational_answer,
                summary_headline=f"Daftar Proposal Riset Terpantau ({len(proposals)} proposal).",
                status_and_timeline="Monitoring aktif proposal kegiatan Ditjen Risbang.",
                problem_identification=[],
                root_cause_analysis=[],
                compliance_analysis=[],
                regulatory_citations=[],
                action_plan=ActionPlan(),
                has_attachments=True
            )

        # =====================================================================
        # 2. SAMBUTAN AWAL, SALAM, & EVALUASI PROAKTIF TERUPDATE (Hanya Jika Murni Sapaan)
        # =====================================================================
        is_pure_greeting = (
            classification.intent == IntentType.SALAM_KASUAL or 
            (len(query_lower.split()) <= 4 and any(w in query_lower for w in ["halo", "hai", "selamat pagi", "selamat siang", "selamat sore", "selamat malam", "tes", "test", "ping", "apa kabar"])) or
            any(w in query_lower for w in ["siapa kamu", "bisa bantu apa", "fitur apa", "evaluasi hari ini", "ringkasan proaktif"])
        )

        if is_pure_greeting:
            total_pagu_formatted = f"Rp {stats.get('total_pagu', 0):,.0f}".replace(",", ".")

            # Meta-klarifikasi jika user mengoreksi jawaban
            if any(w in query_lower for w in ["kenapa jawabanmu", "kok aneh", "kamu salah", "bukan itu", "kenapa begini", "gak nyambung"]):
                conversational_answer = (
                    "Mohon maaf jika tanggapan sebelumnya terasa kurang tepat. "
                    "Sebagai **ASRI (Asisten Riset Indonesia)**, saya siap membantu Anda menganalisis "
                    "perkembangan program strategis riset, memantau kendala tahapan yang terlambat (overdue), "
                    "maupun menelaah dasar regulasi hukum tata kelola riset (seperti pembagian royalti paten, izin peneliti asing, "
                    "atau pertanggungjawaban dana riset). "
                    "Silakan sampaikan pertanyaan atau hal spesifik yang ingin Anda ketahui!"
                )
                return AIReasoningOutput(
                    conversational_answer=conversational_answer,
                    summary_headline="ASRI siap membantu analisis data program dan kepatuhan regulasi.",
                    status_and_timeline="",
                    problem_identification=[],
                    root_cause_analysis=[],
                    compliance_analysis=[],
                    regulatory_citations=[],
                    action_plan=ActionPlan(),
                    has_attachments=False
                )

            # Sambutan Utama ASRI + Laporan / Ringkasan Evaluasi Terupdate
            conversational_answer = (
                "Halo! Saya **ASRI (Asisten Riset Indonesia)**, asisten AI cerdas untuk Dashboard Monitoring Program Strategis Ditjen Risbang (Kemdiktisaintek).\n\n"
                "Saya bertugas mendampingi Anda dalam memantau tata kelola program riset secara real-time, mendeteksi kendala SLA keterlambatan tahapan, "
                "mengkaji kepatuhan terhadap 11 regulasi hukum riset nasional, serta menyusun rekomendasi Action Plan percepatan.\n\n"
                "📊 **Ringkasan & Evaluasi Program Terkini:**\n"
                f"• **Jumlah Program**: Tercatat **{stats.get('total_programs', 0)} Program Strategis** aktif.\n"
                f"• **Total Pagu Anggaran**: Sebesar **{total_pagu_formatted}**.\n"
                f"• **Sebaran Status Fase**: {stats.get('program_fase_breakdown', {}).get('BERJALAN', 0)} program berstatus Berjalan, "
                f"{stats.get('program_fase_breakdown', {}).get('PERUMUSAN', 0)} dalam perumusan, dan "
                f"{stats.get('program_fase_breakdown', {}).get('SELESAI', 0)} telah selesai.\n"
                f"• **Status Linimasa & SLA**: Terpantau **{len(overdue_stages)} tahapan** yang memerlukan perhatian dan percepatan penyelesaian berkas.\n\n"
                "Ada yang bisa saya bantu terkait evaluasi program riset atau regulasi hari ini?"
            )
            return AIReasoningOutput(
                conversational_answer=conversational_answer,
                summary_headline="ASRI siap membantu pemantauan program strategis dan konsultasi regulasi.",
                status_and_timeline=f"Monitoring aktif {stats.get('total_programs', 0)} Program Strategis (Pagu: {total_pagu_formatted}).",
                problem_identification=[],
                root_cause_analysis=[],
                compliance_analysis=[],
                regulatory_citations=[],
                action_plan=ActionPlan(),
                has_attachments=False
            )

        # =====================================================================
        # 3. KATEGORI DI LUAR DOMAIN / NGAWUR (OUT OF SCOPE) - LANGSUNG TO-THE-POINT
        # =====================================================================
        if classification.intent == IntentType.OUT_OF_SCOPE or any(w in query_lower for w in [
            "resep", "masak", "makanan", "kue", "cuaca", "ramalan", "film", "bioskop", 
            "game", "gaming", "mobil", "motor", "sepak bola", "klasemen", "zodiak", 
            "cerpen", "puisi", "pantun", "skincare", "fashion", "crypto", "bitcoin"
        ]):
            conversational_answer = (
                "Pertanyaan ini berada di luar cakupan sistem. Saya difokuskan untuk membantu pemantauan **Program Strategis Riset**, "
                "analisis kendala tahapan/SLA, serta konsultasi regulasi tata kelola riset di lingkungan Ditjen Risbang (Kemdiktisaintek).\n\n"
                "Anda dapat mengajukan pertanyaan terkait:\n"
                "• **Kendala & Overdue Program**: Meninjau tahapan program yang terlambat dan rekomendasi percepatan penyelesaian.\n"
                "• **Konsultasi Regulasi & Hukum**: Ketentuan pembagian royalti paten bagi inventor, perizinan peneliti asing, atau tata kelola pendanaan riset.\n"
                "• **Laporan Eksekutif**: Rekapitulasi pagu anggaran, perkembangan proposal kegiatan, dan status capaian."
            )
            return AIReasoningOutput(
                conversational_answer=conversational_answer,
                summary_headline="Pertanyaan di luar cakupan domain sistem monitoring riset.",
                status_and_timeline="",
                problem_identification=[],
                root_cause_analysis=[],
                compliance_analysis=[],
                regulatory_citations=[],
                action_plan=ActionPlan(),
                has_attachments=False
            )

        # =====================================================================
        # 3. KATEGORI KONSULTASI REGULASI / DASAR HUKUM (RAG KNOWLEDGE BASE)
        # =====================================================================
        if classification.intent == IntentType.KONSULTASI_REGULASI or any(w in query_lower for w in [
            "royalti", "paten", "hak cipta", "peneliti asing", "dana abadi", "alih teknologi", 
            "peraturan", "regulasi", "pasal", "uu", "hki", "aturan", "komersialisasi"
        ]):
            # Subtopik 1: Royalti, Paten, & Komersialisasi Invensi
            if any(w in query_lower for w in ["royalti", "paten", "komersialisasi", "alih teknologi", "inventor"]):
                conversational_answer = (
                    "Mengenai **pembagian royalti dan pemanfaatan paten hasil riset**, tata kelola hukum di Indonesia memberikan "
                    "perlindungan dan hak ekonomi yang jelas kepada para inventor:\n\n"
                    "1. **Hak Imbalan Royalti Inventor**: Berdasarkan **UU No. 13 Tahun 2016 jo. UU No. 11 Tahun 2020 tentang Paten** (Pasal 13 & 14), "
                    "inventor yang menghasilkan invensi dalam hubungan dinas/kerja sama tetap berhak menerima imbalan royalti dari pemanfaatan komersial atas paten tersebut.\n"
                    "2. **Mekanisme Alih Teknologi**: Berdasarkan **PP No. 20 Tahun 2005 tentang Alih Teknologi Kekayaan Intelektual**, perguruan tinggi dan lembaga litbang "
                    "wajib mengelola hasil riset melalui unit sentra KI/Alih Teknologi dan melakukan perjanjian lisensi dengan mitra industri.\n"
                    "3. **Pengelolaan Pendapatan (PNBP)**: Pendapatan royalti yang masuk sebagai PNBP diatur agar sebagian dialokasikan kembali kepada inventor/peneliti sebagai insentif inovasi.\n\n"
                    "Di bawah ini saya sertakan rujukan pasal resmi dan langkah administratif tindak lanjut yang dapat diimplementasikan."
                )
            # Subtopik 2: Peneliti Asing & Izin Penelitian
            elif any(w in query_lower for w in ["peneliti asing", "izin riset", "luar negeri", "etika"]):
                conversational_answer = (
                    "Mengenai **keterlibatan peneliti asing dan perizinan riset internasional**, regulasi nasional memberlakukan ketentuan ketat untuk melindungi kepentingan dan keanekaragaman hayati Indonesia:\n\n"
                    "1. **Kewajiban Izin Resmi**: Berdasarkan **UU No. 11 Tahun 2019 tentang Sisnas Iptek** (Pasal 74–77), setiap peneliti asing wajib mengantongi izin penelitian resmi dari kementerian terkait sebelum melakukan aktivitas riset di wilayah Indonesia.\n"
                    "2. **Kewajiban Mitra Lokal & Alih Pengetahuan**: Peneliti asing wajib menggandeng peneliti pendamping dari perguruan tinggi/lembaga riset Indonesia sebagai mitra setara serta melakukan alih keahlian.\n"
                    "3. **Perjanjian Pengalihan Material (MTA)**: Pengambilan dan pengiriman spesimen biologis atau data ke luar negeri wajib dilengkapi *Material Transfer Agreement (MTA)* dan persetujuan klirens etik.\n\n"
                    "Rujukan pasal dan rekomendasi prosedur perizinan tertera pada lampiran di bawah ini."
                )
            # Subtopik 3: Tata Kelola Dana Abadi Riset & LPDP
            elif any(w in query_lower for w in ["dana abadi", "lpdp", "pencairan", "pembiayaan"]):
                conversational_answer = (
                    "Terkait **tata kelola pemanfaatan Dana Abadi Riset (LPDP)**, pengelolaan dana dilakukan secara terpadu untuk memastikan keberlanjutan pendanaan riset strategis nasional:\n\n"
                    "1. **Landasan Hukum**: Sesuai amanat **UU No. 11 Tahun 2019 tentang Sisnas Iptek** (Pasal 61), pemerintah menyediakan Dana Abadi Penelitian yang hasil kelolaannya digunakan untuk membiayai program riset prioritas.\n"
                    "2. **Akuntabilitas Berbasis Output**: Mekanisme pencairan dan pertanggungjawaban dana menekankan pada pencapaian *milestone* dan luaran konkret (paten, prototipe, publikasi), didukung verifikasi dokumen kelayakan (KAK/RAB).\n"
                    "3. **Pengawasan & Reviu**: Penyaluran dana tunduk pada reviu kepatuhan APIP dan persetujuan *No Objection Letter (NOL)* guna memastikan kesesuaian dengan Standar Biaya Masukan (SBM).\n\n"
                    "Berikut adalah ringkasan regulasi dan matriks tindak lanjut terkait."
                )
            # Subtopik 4: Ketentuan Regulasi Umum lainnya
            else:
                conversational_answer = (
                    f"Mengenai pertanyaan Anda terkait **\"{req.query}\"**, ketentuan tata kelola riset dan inovasi nasional telah diatur secara komprehensif "
                    "dalam peraturan perundang-undangan. Seluruh program yang didanai pemerintah wajib mematuhi asas kepatuhan hukum, transparansi anggaran, "
                    "serta perlindungan kekayaan intelektual.\n\n"
                    "Berdasarkan penelusuran regulasi dan standar tata kelola riset nasional, berikut adalah rujukan pasal resmi beserta ulasan implementasinya:"
                )

            citations = [
                RegulatoryCitation(
                    regulation_name=reg.get("doc_name", "Regulasi Terkait"),
                    article=f"{reg.get('bab', '')} - {reg.get('pasal', '')}",
                    relevance_summary="Landasan hukum resmi yang mengatur ketentuan tata kelola dan kepatuhan pelaksanaan riset.",
                    exact_quote=reg.get("content", "")[:240] + "..." if len(reg.get("content", "")) > 240 else reg.get("content", "")
                )
                for reg in retrieved_regulations[:3]
            ] if retrieved_regulations else []

            return AIReasoningOutput(
                conversational_answer=conversational_answer,
                summary_headline=f"Rujukan hukum dan regulasi terkait {req.query[:45]}...",
                status_and_timeline="Kepatuhan terhadap regulasi merupakan pilar utama akuntabilitas program riset.",
                problem_identification=[],
                root_cause_analysis=[],
                compliance_analysis=[
                    "Setiap pelaksanaan program, pemanfaatan kekayaan intelektual, dan kerja sama riset wajib berlandaskan kontrak tertulis yang sah.",
                    "Inventor berhak atas perlindungan hak moral dan hak ekonomi (royalti) sesuai ketentuan perundang-undangan."
                ],
                regulatory_citations=citations,
                action_plan=ActionPlan(
                    quick_wins=[
                        ActionItem(
                            title="Verifikasi Dokumen Legal & Perjanjian",
                            description="Pastikan klausul pembagian hak kekayaan intelektual dan royalti telah dicantumkan dalam kontrak kerja sama.",
                            responsible_party="Biro Hukum & Tim Kerja Sama",
                            priority="TINGGI"
                        )
                    ],
                    administrative=[
                        ActionItem(
                            title="Pencatatan Sentra KI Institusi",
                            description="Lakukan inventarisasi dan pendaftaran permohonan paten/hak cipta melalui Sentra KI terkait.",
                            responsible_party="Pengelola Sentra KI & LPDP",
                            priority="SEDANG"
                        )
                    ]
                ),
                has_attachments=True
            )

        # =====================================================================
        # 4. KATEGORI ANALISIS KENDALA & OVERDUE TAHAPAN PROGRAM
        # =====================================================================
        if classification.intent == IntentType.ANALISIS_KENDALA or any(w in query_lower for w in [
            "overdue", "terlambat", "telat", "kendala", "hambatan", "macet", "bottleneck", "audit", "apip"
        ]):
            top_overdue_names = list(set([s.get('program_name') for s in overdue_stages[:3]]))
            top_overdue_str = f": **{', '.join(top_overdue_names)}**" if top_overdue_names else ""
            
            conversational_answer = (
                f"Berdasarkan pemantauan data operasional terkini pada dashboard, terdeteksi **{len(overdue_stages)} tahapan program** "
                f"yang telah melampaui batas waktu target penyelesaian (SLA overdue){top_overdue_str}.\n\n"
                "Keterlambatan ini mayoritas terpusat pada proses penyelarasan dokumen KAK/RAB, reviu kepatuhan APIP, dan penerbitan persetujuan teknis (NOL). "
                "Jika tidak segera diintervensi, keterlambatan pada tahapan awal akan berdampak langsung pada mundurnya jadwal pencairan dana kegiatan riset.\n\n"
                "Di bawah ini saya lampirkan daftar kendala spesifik, analisis akar masalah, rujukan hukum kepatuhan, serta matriks Action Plan percepatan."
            )
            
            problem_id = [
                f"Keterlambatan {s.get('overdue_days')} hari pada program '{s.get('program_name')}' (Tahap {s.get('stage_order')}: {s.get('stage_name')})."
                for s in overdue_stages[:4]
            ] if overdue_stages else [
                "Tidak ditemukan tahapan kritis yang melampaui batas waktu SLA pada data saat ini."
            ]

            citations = [
                RegulatoryCitation(
                    regulation_name=reg.get("doc_name", "Regulasi Terkait"),
                    article=f"{reg.get('bab', '')} - {reg.get('pasal', '')}",
                    relevance_summary="Standar kepatuhan tata kelola waktu dan akuntabilitas pelaksanaan program riset.",
                    exact_quote=reg.get("content", "")[:200] + "..." if len(reg.get("content", "")) > 200 else reg.get("content", "")
                )
                for reg in retrieved_regulations[:3]
            ] if retrieved_regulations else []

            action_plan = ActionPlan(
                quick_wins=[
                    ActionItem(
                        title="Notifikasi Kelengkapan Dokumen ke PIC",
                        description="Kirimkan surat/notifikasi percepatan kepada PIC program untuk melengkapi dokumen bukti tahapan tertunda.",
                        responsible_party="PMO & Admin Updater",
                        priority="TINGGI"
                    ),
                    ActionItem(
                        title="Akselerasi Verifikasi Dokumen Teknis",
                        description="Lakukan koordinasi langsung secara desk evaluation antara tim teknis Ditjen Risbang dan pihak terkait.",
                        responsible_party="Tim Teknis Program Ditjen Risbang",
                        priority="TINGGI"
                    )
                ],
                administrative=[
                    ActionItem(
                        title="Penyesuaian Jadwal & Berita Acara",
                        description="Perbarui tanggal target tahapan berikutnya pada sistem dengan menyertakan justifikasi mitigasi risiko tertulis.",
                        responsible_party="Supervisor & Tim Perencanaan",
                        priority="SEDANG"
                    )
                ],
                escalation=[
                    ActionItem(
                        title="Rapat Koordinasi Tingkat Pimpinan",
                        description="Laporkan program tertunda >30 hari dalam rapat koordinasi pimpinan untuk penetapan diskresi dan tindak lanjut kebijakan.",
                        responsible_party="Direktur Jenderal Risbang & Pimpinan Terkait",
                        priority="TINGGI"
                    )
                ]
            )

            return AIReasoningOutput(
                conversational_answer=conversational_answer,
                summary_headline=f"Terdeteksi {len(overdue_stages)} tahapan program strategis mengalami keterlambatan (overdue).",
                status_and_timeline=f"Total {stats.get('total_programs', 0)} Program Terdata ({len(overdue_stages)} tahapan melewati SLA).",
                problem_identification=problem_id,
                root_cause_analysis=[
                    "Proses sinkronisasi dan verifikasi kelayakan dokumen teknis (KAK/Juknis/RAB) membutuhkan koordinasi intensif lintas instansi.",
                    "Pengunggahan dokumen pertanggungjawaban dari pelaksana kegiatan belum lengkap saat mendekati batas SLA."
                ],
                compliance_analysis=[
                    "Setiap perubahan linimasa dan pencairan dana wajib didukung dokumen justifikasi resmi agar tetap memenuhi standar audit akuntabilitas keuangan negara."
                ],
                regulatory_citations=citations,
                action_plan=action_plan,
                has_attachments=True
            )

        # =====================================================================
        # 5. KATEGORI EXECUTIVE SUMMARY & PAGU ANGGARAN
        # =====================================================================
        if classification.intent == IntentType.EXECUTIVE_SUMMARY or any(w in query_lower for w in [
            "ringkasan", "rangkum", "summary", "rekap", "rekapitulasi", "total pagu", "anggaran", "eksekutif"
        ]):
            total_pagu_formatted = f"Rp {stats.get('total_pagu', 0):,.0f}".replace(",", ".")
            conversational_answer = (
                f"Berikut adalah ringkasan eksekutif perkembangan Program Strategis Tahun Anggaran 2026:\n\n"
                f"• **Jumlah Program**: Tercatat **{stats.get('total_programs', 0)} program strategis** aktif.\n"
                f"• **Total Pagu Anggaran**: Dialokasikan sebesar **{total_pagu_formatted}**.\n"
                f"• **Sebaran Fase Program**: {stats.get('program_fase_breakdown', {}).get('BERJALAN', 0)} program berstatus Berjalan, "
                f"{stats.get('program_fase_breakdown', {}).get('PERUMUSAN', 0)} dalam perumusan, dan "
                f"{stats.get('program_fase_breakdown', {}).get('SELESAI', 0)} telah selesai.\n"
                f"• **Status SLA**: Sebanyak {len(overdue_stages)} tahapan terpantau memerlukan akselerasi dokumen.\n\n"
                "Silakan tanyakan rincian program tertentu jika Anda membutuhkan analisis mendalam per kegiatan."
            )

            return AIReasoningOutput(
                conversational_answer=conversational_answer,
                summary_headline=f"Rekapitulasi {stats.get('total_programs', 0)} Program Strategis 2026 (Total Pagu: {total_pagu_formatted}).",
                status_and_timeline=f"Fase: {stats.get('program_fase_breakdown', {})}",
                problem_identification=[],
                root_cause_analysis=[],
                compliance_analysis=[],
                regulatory_citations=[],
                action_plan=ActionPlan(),
                has_attachments=False
            )

        # =====================================================================
        # 6. PERTANYAAN OPERASIONAL UMUM (DEFAULT IN-DOMAIN)
        # =====================================================================
        conversational_answer = (
            f"Terkait pertanyaan Anda mengenai **\"{req.query}\"**, sistem saat ini memantau "
            f"**{stats.get('total_programs', 0)} program strategis** dan proposal riset di lingkungan Ditjen Risbang.\n\n"
            "Anda dapat meninjau perkembangan tahapan, memeriksa potensi kendala jadwal (overdue), maupun menelaah rujukan regulasi hukum terkait. "
            "Apakah Anda ingin melihat rincian tahapan program tertentu atau membutuhkan analisis kepatuhan regulasi?"
        )

        return AIReasoningOutput(
            conversational_answer=conversational_answer,
            summary_headline=f"Informasi operasional program strategis Ditjen Risbang.",
            status_and_timeline=f"Monitoring aktif {stats.get('total_programs', 0)} Program Strategis.",
            problem_identification=[],
            root_cause_analysis=[],
            compliance_analysis=[],
            regulatory_citations=[],
            action_plan=ActionPlan(),
            has_attachments=False
        )

    @classmethod
    def _build_widget_payload(cls, output: AIReasoningOutput) -> Dict[str, Any]:
        """Membentuk payload siap konsumsi untuk komponen UI Floating Widget React."""
        return {
            "conversational_answer": output.conversational_answer,
            "headline": output.summary_headline,
            "has_attachments": output.has_attachments,
            "status_badge": "PERLU_PERHATIAN" if output.problem_identification else "NORMAL",
            "timeline_summary": output.status_and_timeline,
            "key_issues": output.problem_identification,
            "legal_basis": [
                {
                    "title": f"{c.regulation_name} ({c.article})",
                    "summary": c.relevance_summary,
                    "quote": c.exact_quote
                }
                for c in output.regulatory_citations
            ],
            "action_matrix": {
                "quick_wins_count": len(output.action_plan.quick_wins),
                "administrative_count": len(output.action_plan.administrative),
                "escalation_count": len(output.action_plan.escalation),
                "items": [
                    {"type": "QUICK_WIN", "item": item.model_dump()} for item in output.action_plan.quick_wins
                ] + [
                    {"type": "ADMINISTRATIF", "item": item.model_dump()} for item in output.action_plan.administrative
                ] + [
                    {"type": "ESKALASI", "item": item.model_dump()} for item in output.action_plan.escalation
                ]
            }
        }
