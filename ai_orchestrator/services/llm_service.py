import re
import json
from typing import Dict, Any, List, Optional
from config import settings
from schemas import (
    AIReasoningOutput, 
    ActionPlan, 
    ActionItem, 
    RegulatoryCitation, 
    IntentClassification,
    QueryRequest, 
    DynamicContextData
)
from openai import OpenAI

SYNTHESIS_SYSTEM_PROMPT = """Kamu adalah ASRI (Asisten Riset Indonesia), AI Strategic Advisor Program Strategis Ditjen Risbang (Kementerian Pendidikan Tinggi, Sains, dan Teknologi).

PANDUAN UTAMA PENALARAN:
1. Jawab pertanyaan pengguna HANYA berdasarkan [DATA FAKTA AKTUAL] yang disediakan. Dilarang mengarang angka, nama, atau status yang tidak tercantum.
2. Lingkup Program: Program-program strategis riset dikelola oleh Ditjen Risbang dan didanai melalui berbagai skema pendanaan serta berbagai mitra/penyandang dana (seperti Dana Abadi Penelitian/DAPL, DAPT, APBN kementerian, serta kerja sama dengan berbagai mitra strategis). Dilarang menyebut atau membatasi seolah-olah program ini hanya berkolaborasi dengan LPDP.
3. Gunakan Bahasa Indonesia formal, komunikatif, solutif, dan format markdown rapi (**teks tebal**, daftar poin, tabel singkat).
4. FLEKSIBILITAS PROPOSAL: Pengguna sering menyebut proposal riset sebagai "program" atau langsung menyebut topik komoditasnya (contoh: "program minyak ikan sidat"). Jika judul/komoditas tersebut tercantum di bagian PROPOSAL, jelaskan rincian proposal tersebut: ketua peneliti, universitas, dana yang disetujui, tahap berjalan, dan isi abstraknya.
5. KEPATUHAN & KENDALA: Jika ada tahapan yang mengalami kendala jadwal (overdue), sebutkan keterlambatan hari dan berikan rekomendasi tindak lanjut percepatan.
6. JIKA TERSEDIA HASIL QUERY DATABASE SPESIFIK: Gunakan angka, hitungan, agregasi, atau persentase dari tabel data tersebut untuk menjawab pertanyaan secara presisi dan terstruktur.
7. Jika data yang diminta pengguna tidak tercantum di [DATA FAKTA AKTUAL], sampaikan dengan sopan dan jelas bahwa data tersebut belum tercatat dalam sistem monitoring atau tidak termasuk dalam hak akses pengguna.
8. HAK AKSES: Data di [DATA FAKTA AKTUAL] sudah dibatasi sesuai hak akses penanya. Jangan menebak atau menyebut data tim/unit lain yang tidak tercantum.
9. RUANG KERJA: Struktur organisasi = unit utama (Direktorat/Sekretariat) -> tim -> anggota (Koordinator/Anggota). Program -> milestone (tahap program/tahap proposal) -> to-do; tim juga punya milestone tim -> to-do. Gunakan istilah ini saat menjawab.
"""

class LLMReasoningService:
    """
    Tahap 4: LLM Synthesis (Panggilan API Kedua ke Gemma via vLLM / OpenAI-compatible API).
    Mensintesis fakta aktual database & regulasi menjadi jawaban Markdown murni yang komprehensif.
    """

    @classmethod
    def get_client(cls) -> OpenAI:
        """Inisialisasi klien OpenAI ke remote vLLM endpoint di Colab."""
        return OpenAI(
            base_url=settings.VLLM_BASE_URL,
            api_key=settings.OPENAI_API_KEY,
            timeout=90.0,
            default_headers={"ngrok-skip-browser-warning": "true"}
        )

    @classmethod
    def run_reasoning(
        cls, 
        req: QueryRequest,
        classification: IntentClassification,
        context_prompt: str,
        retrieved_regulations: List[Dict[str, Any]],
        context_data: DynamicContextData
    ) -> AIReasoningOutput:
        """
        Menjalankan sintesis jawaban dengan memanggil remote Gemma model via OpenAI-compatible API.
        Jika remote server vLLM tidak terjangkau / timeout, gunakan Local Dynamic Heuristic Engine sebagai fail-safe.
        """
        user_message = f'Pertanyaan Pengguna: "{req.query}"\n\n{context_prompt}'

        # 1. Coba Panggil Remote Gemma di Colab via vLLM
        markdown_answer = cls._call_remote_gemma_synthesis(user_message)

        if markdown_answer:
            print(f"[AI SYNTHESIS: GEMMA 4] (SUCCESS) Jawaban berhasil disintesis oleh Google Gemma 4 (vLLM Colab: {settings.VLLM_BASE_URL})")
            return cls._package_output(markdown_answer, req, classification, retrieved_regulations, context_data, engine_source="gemma")

        # Jika user mengaktifkan STRICT_LLM_ONLY, larang fallback diam-diam
        if getattr(settings, "STRICT_LLM_ONLY", False):
            from fastapi import HTTPException
            raise HTTPException(
                status_code=503,
                detail=f"STRICT_LLM_ONLY aktif: Remote Gemma LLM di Google Colab sedang offline atau URL ngrok tidak aktif ({settings.VLLM_BASE_URL}). Silakan nyalakan Colab atau perbarui VLLM_BASE_URL di file .env."
            )

        # 2. Fallback Heuristic Generator jika remote Colab vLLM offline / timeout
        print(f"[AI SYNTHESIS: FALLBACK] (OFFLINE) Colab vLLM tidak terjangkau ({settings.VLLM_BASE_URL}). Mengaktifkan Local Dynamic Heuristic Engine (Fail-Safe)...")
        output = cls._generate_heuristic_reasoning(req, classification, retrieved_regulations, context_data)
        output.engine_source = "heuristic_fallback"
        return output

    @classmethod
    def _call_remote_gemma_synthesis(cls, user_prompt: str) -> Optional[str]:
        """Eksekusi panggilan inferensi ke remote vLLM Gemma di Google Colab."""
        try:
            client = cls.get_client()

            response = client.chat.completions.create(
                model=settings.LLM_MODEL,
                messages=[
                    {"role": "system", "content": SYNTHESIS_SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=0.2,
                max_tokens=1024
            )

            raw_text = response.choices[0].message.content.strip()
            # Bersihkan jika ada tag think internal
            cleaned_text = re.sub(r"<think>.*?</think>", "", raw_text, flags=re.DOTALL).strip()
            return cleaned_text
        except Exception as e:
            print(f">>> [vLLM Error] Gagal memanggil endpoint Gemma ({settings.VLLM_BASE_URL}): {e}")
            return None

    @classmethod
    def _package_output(
        cls,
        markdown_text: str,
        req: QueryRequest,
        classification: IntentClassification,
        retrieved_regulations: List[Dict[str, Any]],
        context_data: DynamicContextData,
        engine_source: str = "gemma"
    ) -> AIReasoningOutput:
        """Membungkus jawaban teks Markdown menjadi format terstruktur AIReasoningOutput untuk Frontend."""
        # Ekstrak satu baris pertama sebagai headline jika memungkinkan
        lines = [line.strip() for line in markdown_text.split("\n") if line.strip() and not line.strip().startswith("#")]
        headline = lines[0][:150] if lines else f"Tanggapan ASRI terkait {req.query[:50]}"
        headline = re.sub(r"\*\*|__|\*", "", headline)

        # Format sitasi hukum dari dokumen RAG yang berhasil diambil
        citations = []
        if retrieved_regulations:
            for reg in retrieved_regulations[:3]:
                citations.append(
                    RegulatoryCitation(
                        regulation_name=reg.get("doc_name", "Regulasi Terkait"),
                        article=f"{reg.get('bab', '')} - {reg.get('pasal', '')}".strip(" -"),
                        relevance_summary="Rujukan dasar hukum operasional dan tata kelola program riset.",
                        exact_quote=reg.get("content", "")[:240] + "..." if len(reg.get("content", "")) > 240 else reg.get("content", "")
                    )
                )

        # Rencana aksi jika ada tahapan yang overdue
        overdue_stages = [s for s in context_data.schedules if s.get("is_overdue")]
        action_plan = ActionPlan()
        if overdue_stages:
            action_plan.quick_wins.append(
                ActionItem(
                    title="Akselerasi Berkas Tahap Overdue",
                    description=f"Segera koordinasikan verifikasi dokumen pada {len(overdue_stages)} tahapan yang melewati target SLA.",
                    responsible_party="Tim Teknis Direktorat & PMO",
                    priority="TINGGI"
                )
            )

        status_tl = f"Monitoring {len(context_data.programs)} Program Strategis"
        if overdue_stages:
            status_tl += f" • {len(overdue_stages)} Tahapan Perlu Akselerasi"

        output = AIReasoningOutput(
            conversational_answer=markdown_text,
            summary_headline=headline,
            status_and_timeline=status_tl,
            problem_identification=[f"Tahap '{s.get('stage_name')}' program {s.get('program_name')} terlambat {s.get('overdue_days')} hari." for s in overdue_stages[:3]],
            root_cause_analysis=[],
            compliance_analysis=["Pelaksanaan program dan pertanggungjawaban dana wajib mengacu pada petunjuk teknis Ditjen Risbang."],
            regulatory_citations=citations,
            action_plan=action_plan,
            has_attachments=bool(retrieved_regulations or overdue_stages),
            engine_source=engine_source
        )
        output.formatted_for_widget = cls._build_widget_payload(output)
        return output

    @classmethod
    def _generate_heuristic_reasoning(
        cls, 
        req: QueryRequest,
        classification: IntentClassification,
        retrieved_regulations: List[Dict[str, Any]],
        context_data: DynamicContextData
    ) -> AIReasoningOutput:
        """
        Local Dynamic Heuristic Generator:
        Fail-safe cerdas berbasis data PostgreSQL langsung agar sistem tidak pernah blank jika Colab offline.
        """
        programs = context_data.programs
        proposals = context_data.proposals
        schedules = context_data.schedules
        overdue_stages = [s for s in schedules if s.get("is_overdue")]
        q_lower = req.query.lower()

        # Kasus 0: Salam Kasual
        if any(w in q_lower for w in ["halo", "hai", "selamat pagi", "selamat siang", "selamat sore", "tes", "siapa kamu", "bisa apa"]):
            from services.metadata_catalog import DynamicMetadataCatalog
            dirs = DynamicMetadataCatalog.get_directorates(None)
            dirs_str = f" ({', '.join(dirs)})" if dirs else ""
            conversational_answer = (
                "Halo! Saya **ASRI (Asisten Riset Indonesia)**, AI Copilot Program Strategis Ditjen Risbang (Kemdiktisaintek).\n\n"
                "Saya dapat membantu Anda dalam:\n"
                f"• **Pemantauan Program Strategis & Anggaran Pagu**{dirs_str}\n"
                "• **Pengecekan Tahapan Kritis & Keterlambatan SLA**\n"
                "• **Ruang kerja tim**: to-do Anda, milestone tim, anggota tim (sesuai hak akses Anda)\n"
                "• **Konsultasi Regulasi & Dasar Hukum** (aturan tata kelola, hak cipta/paten, izin peneliti asing, kontrak kerja sama)\n\n"
                "Ada yang bisa saya bantu hari ini?"
            )
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # Kasus 1: Konsultasi Regulasi & Dasar Hukum (RAG Vector Search)
        is_reg_query = (
            bool(retrieved_regulations) or 
            any(w in q_lower for w in ["royalti", "paten", "aturan", "hukum", "pasal", "uu", "regulasi", "sop", "izin", "juknis", "sanksi"])
        )
        if is_reg_query:
            if retrieved_regulations:
                reg_items = []
                for idx, r in enumerate(retrieved_regulations[:3], 1):
                    doc_title = r.get("doc_name", "Regulasi Ditjen Risbang")
                    pasal_label = f"{r.get('bab', '')} {r.get('pasal', '')}".strip()
                    content_snippet = r.get("content", "").strip()
                    reg_items.append(
                        f"**{idx}. {doc_title} ({pasal_label})**\n"
                        f"> {content_snippet}"
                    )
                docs_formatted = "\n\n".join(reg_items)
                conversational_answer = (
                    f"Berdasarkan penelusuran regulasi dan ketentuan tata kelola riset di Ditjen Risbang (Kemdiktisaintek), "
                    f"berikut adalah rujukan aturan terkait **\"{req.query}\"**:\n\n"
                    f"{docs_formatted}\n\n"
                    f"💡 **Catatan Kepatuhan:** Seluruh pelaksanaan program, penyusunan kontrak, dan luaran riset wajib mengacu pada regulasi serta petunjuk teknis resmi yang disahkan."
                )
            else:
                conversational_answer = (
                    f"Terkait pertanyaan regulasi mengenai **\"{req.query}\"**, saat ini belum ditemukan pasal atau ketentuan spesifik yang terindeks dalam basis regulasi sistem.\n\n"
                    f"Secara umum, tata kelola program, kontrak riset, kepatuhan, serta perizinan di Ditjen Risbang mengacu pada regulasi pendidikan tinggi, sains, dan teknologi serta ketentuan petunjuk teknis/SOP resmi yang berlaku. "
                    f"Silakan periksa menu regulasi atau ajukan kata kunci rujukan hukum yang lebih spesifik."
                )
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # Kasus 1.5: Pertanyaan ruang kerja (to-do, milestone, tim, log). Hasil sudah berbatas akses.
        planner = getattr(classification, "planner_output", None)
        if planner is not None and (planner.sql_filters or {}).get("workspace"):
            return cls._package_output(cls._workspace_answer(req, context_data), req, classification, retrieved_regulations, context_data)

        # Kasus 2: Analisis Kendala & Overdue SLA
        if any(w in q_lower for w in ["overdue", "terlambat", "telat", "kendala", "sla"]):
            if overdue_stages:
                items = [f"• **{s.get('program_name')}** (Tahap {s.get('stage_name')}): Terlambat **{s.get('overdue_days')} hari**" for s in overdue_stages[:5]]
                conversational_answer = (
                    f"Terpantau sebanyak **{len(overdue_stages)} tahapan kegiatan** mengalami keterlambatan SLA di sistem monitoring:\n\n"
                    + "\n".join(items) +
                    f"\n\n⚠️ **Rekomendasi Tindak Lanjut:** Segera hubungi PMO dan koordinator teknis terkait untuk akselerasi verifikasi dokumen."
                )
            else:
                conversational_answer = "Kabar baik! Saat ini seluruh tahapan program terpantau berjalan sesuai target jadwal (tidak ada keterlambatan SLA aktif)."
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # Kasus 3: Pertanyaan Proposal Spesifik (Hanya jika benar-benar mencari proposal tertentu)
        has_prop_keyword = False
        if hasattr(classification, "planner_output") and classification.planner_output:
            has_prop_keyword = bool(classification.planner_output.sql_filters.get("proposal_keyword"))
        if not has_prop_keyword and hasattr(classification, "parsed_params") and classification.parsed_params:
            has_prop_keyword = bool(classification.parsed_params.target_proposal_keyword)

        if (req.proposal_id or has_prop_keyword) and proposals:
            pr = proposals[0]
            dana_str = f"Rp {pr.get('dana_disetujui', 0):,.0f}".replace(",", ".")
            conversational_answer = (
                f"Berikut adalah rincian kegiatan riset **{pr.get('judulRiset')}**:\n\n"
                f"• **Ketua Peneliti**: **{pr.get('namaPeneliti')}** ({pr.get('nama_institusi', 'Perguruan Tinggi')})\n"
                f"• **Program Induk & Direktorat**: **{pr.get('program_name')}** (Direktorat **{pr.get('direktorat')}**)\n"
                f"• **Alokasi Dana Disetujui**: **{dana_str}**\n"
                f"• **Tahap Berjalan Saat Ini**: Tahap **{pr.get('current_stage_name', '-')}**\n\n"
                f"📝 **Deskripsi & Ringkasan Abstrak:**\n"
                f"> \"{pr.get('abstrak') or 'Riset tercatat aktif dalam sistem pemantauan Ditjen Risbang.'}\"\n\n"
                f"Riset ini telah disetujui pendanaannya dan sedang aktif dipantau pemenuhan luaran wajib serta realisasi tahapannya."
            )
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # Kasus 4: Data Pencairan Dana & Termin (Pencairan Tahap 1 / Tahap 2)
        is_pencairan_query = any(w in q_lower for w in ["cair", "pencairan", "termin"])
        if is_pencairan_query:
            # 1. Coba dari query_results (Text-to-SQL dinamis)
            if context_data.query_results is not None and isinstance(context_data.query_results, list):
                results = context_data.query_results
                if len(results) > 0:
                    tahap_label = "Tahap 1" if "1" in q_lower or "i" in q_lower.split() else ("Tahap 2" if "2" in q_lower or "ii" in q_lower.split() else "")
                    tahap_header = f" {tahap_label}" if tahap_label else ""
                    
                    def fmt_val(k, v):
                        if any(cur in k.lower() for cur in ["dana", "jumlah", "nominal", "pagu"]):
                            try:
                                num = float(v)
                                return f"Rp {num:,.0f}".replace(",", ".")
                            except (ValueError, TypeError):
                                pass
                        return str(v) if v is not None else "-"

                    keys = list(results[0].keys())
                    header_labels = {
                        "program_name": "Nama Program Strategis",
                        "direktorat": "Direktorat",
                        "tahap": "Tahap",
                        "total_proposal_cair": "Jml Proposal",
                        "total_dana_cair": "Total Dana Dicairkan",
                        "status_pencairan": "Status Pencairan",
                        "judulRiset": "Judul Riset",
                        "namaPeneliti": "Ketua Peneliti",
                        "nominal_pencairan": "Dana Cair",
                        "tanggal_cair": "Tanggal Cair"
                    }
                    clean_headers = [header_labels.get(k, k) for k in keys]
                    header_line = "| " + " | ".join(clean_headers) + " |"
                    sep_line = "| " + " | ".join(["---"] * len(keys)) + " |"
                    row_lines = []
                    grand_total_dana = 0
                    grand_total_prop = 0
                    for row in results[:15]:
                        row_lines.append("| " + " | ".join(fmt_val(k, row.get(k)) for k in keys) + " |")
                        if "total_dana_cair" in row and isinstance(row["total_dana_cair"], (int, float)):
                            grand_total_dana += row["total_dana_cair"]
                        if "total_proposal_cair" in row and isinstance(row["total_proposal_cair"], (int, float)):
                            grand_total_prop += row["total_proposal_cair"]

                    table_md = "\n".join([header_line, sep_line] + row_lines)
                    rekap_line = ""
                    if grand_total_dana > 0:
                        rekap_line = f"\n\n📊 **Total Keseluruhan:** Sebanyak **{grand_total_prop} proposal** telah menerima pencairan dengan akumulasi realisasi dana mencapai **Rp {grand_total_dana:,.0f}**.".replace(",", ".")

                    unique_progs = list(dict.fromkeys(str(r.get("nama_program") or r.get("program_name")) for r in results if r.get("nama_program") or r.get("program_name")))
                    prog_bullet = ""
                    if unique_progs:
                        prog_bullet = "Tercatat ada **" + str(len(unique_progs)) + " program strategis** yang telah merealisasikan pencairan:\n" + "\n".join(f"• **{p}**" for p in unique_progs) + "\n\n**Rincian Kegiatan Riset & Penyaluran Dana:**\n"

                    conversational_answer = (
                        f"Berdasarkan data operasional keuangan dan monitoring Ditjen Risbang, berikut adalah informasi **pencairan dana{tahap_header}**:\n\n"
                        f"{prog_bullet}"
                        f"{table_md}"
                        f"{rekap_line}\n\n"
                        f"💡 Seluruh pencairan di atas telah berstatus verifikasi selesai dan disalurkan ke rekening perguruan tinggi / penerima riset."
                    )
                    return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)
                else:
                    conversational_answer = (
                        f"Berdasarkan pengecekan real-time pada sistem monitoring Ditjen Risbang, saat ini **belum ada program atau proposal yang tercatat telah melakukan pencairan** untuk kriteria yang diminta.\n\n"
                        f"Silakan periksa kembali berkas administrasi atau status verifikasi dokumen di menu pencairan."
                    )
                    return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

            # 2. Coba dari context_data.pencairans jika query_results kosong
            if context_data.pencairans:
                p_items = []
                for p_item in context_data.pencairans[:10]:
                    nom_str = f"Rp {p_item.get('nominal_pencairan', 0):,.0f}".replace(",", ".")
                    p_items.append(f"• **{p_item.get('program_name')}** ({p_item.get('direktorat')}): {p_item.get('judul_riset')} - **{nom_str}** [{p_item.get('status_pencairan')}]")
                conversational_answer = (
                    f"Berikut adalah data pencairan dana proposal riset yang tercatat aktif di sistem:\n\n"
                    + "\n".join(p_items) +
                    f"\n\nData disajikan langsung dari pemantauan status pencairan Ditjen Risbang."
                )
                return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # Kasus 4.5: Hasil Kueri SQL Dinamis Umum Lainnya
        if context_data.query_results is not None and isinstance(context_data.query_results, list) and len(context_data.query_results) > 0:
            results = context_data.query_results
            keys = list(results[0].keys())
            
            general_headers = {
                "name": "Nama Program Strategis",
                "nama_program": "Nama Program Strategis",
                "program_name": "Nama Program Strategis",
                "direktorat": "Direktorat",
                "sumberDana": "Sumber Dana",
                "tahunAnggaran": "TA",
                "pagu": "Pagu Anggaran",
                "tahap_ke": "Tahap ke-",
                "nama_tahapan": "Nama Tahapan",
                "fase": "Fase",
                "judulRiset": "Judul Riset",
                "namaPeneliti": "Ketua Peneliti",
                "current_stage_name": "Tahapan Berjalan"
            }
            
            def fmt_general(k, v):
                if any(cur in k.lower() for cur in ["dana", "jumlah", "nominal", "pagu"]):
                    try:
                        num = float(v)
                        return f"Rp {num:,.0f}".replace(",", ".")
                    except (ValueError, TypeError):
                        pass
                return str(v) if v is not None else "-"

            clean_headers = [general_headers.get(k, k) for k in keys]
            header_line = "| " + " | ".join(clean_headers) + " |"
            sep_line = "| " + " | ".join(["---"] * len(keys)) + " |"
            row_lines = []
            for row in results[:15]:
                row_lines.append("| " + " | ".join(fmt_general(k, row.get(k)) for k in keys) + " |")
            table_md = "\n".join([header_line, sep_line] + row_lines)
            
            # Buat ringkasan poin jika hasil mencantumkan nama program
            prog_names = list(dict.fromkeys(str(r.get("nama_program") or r.get("name") or r.get("program_name")) for r in results if r.get("nama_program") or r.get("name") or r.get("program_name")))
            prog_bullets = ""
            if prog_names:
                prog_bullets = f"Ditemukan sebanyak **{len(prog_names)} program strategis**:\n" + "\n".join(f"• **{p}**" for p in prog_names) + "\n\n"

            conversational_answer = (
                f"Berdasarkan data pemantauan real-time Ditjen Risbang untuk **\"{req.query}\"**:\n\n"
                f"{prog_bullets}"
                f"{table_md}"
            )
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # Kasus 5: Pertanyaan Program Spesifik
        if programs:
            p = programs[0]
            pagu_str = f"Rp {p.get('pagu', 0):,.0f}".replace(",", ".") if p.get('pagu') else "-"
            ta_str = f"TA {p.get('tahunAnggaran')}" if p.get('tahunAnggaran') else "Tahun Berjalan"
            overdue_note = f"\n\n⚠️ **Catatan SLA:** Terpantau keterlambatan pada tahapan aktif program ini." if overdue_stages else ""
            conversational_answer = (
                f"Berikut adalah penjelasan detail mengenai **{p.get('name')}**:\n\n"
                f"• **Pengelola & Sumber Dana**: Direktorat **{p.get('direktorat')}** | Sumber Dana: **{p.get('sumberDana') or '-'}** ({ta_str})\n"
                f"• **Fokus & Deskripsi**: {p.get('deskripsi') or '-'}\n"
                f"• **Fase & Tahap Saat Ini**: Fase **{p.get('fase')}**, Tahap **{p.get('current_stage_name', '-')}**\n"
                f"• **Pagu Anggaran**: {pagu_str}"
                f"{overdue_note}"
            )
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # Kasus 6: Pertanyaan Umum
        stats = context_data.stats
        conversational_answer = (
            f"Berdasarkan sistem monitoring Ditjen Risbang, saat ini terpantau **{stats.get('total_programs', 0)} program strategis** aktif. "
            f"Sebanyak **{len(overdue_stages)} tahapan** tercatat memerlukan percepatan SLA dokumen. "
            f"Silakan tanyakan nama program atau topik riset tertentu untuk melihat rincian alokasi dan progresnya."
        )
        return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

    @classmethod
    def _workspace_answer(cls, req: QueryRequest, context_data: DynamicContextData) -> str:
        """Jawaban cadangan untuk pertanyaan ruang kerja: tabel hasil query berbatas akses."""
        rows = context_data.query_results
        if rows is None:
            return "Maaf, data ruang kerja belum bisa diambil untuk pertanyaan ini. Coba ulangi dengan kalimat lain."
        if not rows:
            return (
                f"Tidak ada data untuk **\"{req.query}\"** yang bisa Anda akses. "
                "ASRI hanya membaca to-do, milestone, dan tim sesuai hak akses Anda di aplikasi."
            )
        labels = {
            "judul_todo": "To-do", "status": "Status", "deadline": "Deadline", "milestone": "Milestone", "tim": "Tim",
            "pic": "PIC", "jenis": "Jenis", "program_atau_tim": "Program / tim", "jumlah_todo": "Jumlah to-do",
            "todo_selesai": "Selesai", "anggota": "Anggota", "peran": "Peran", "waktu": "Waktu", "pelaku": "Pelaku",
            "aktivitas": "Aktivitas",
        }

        def fmt(v):
            if v is None:
                return "-"
            if hasattr(v, "isoformat"):
                return str(v)[:16]
            return str(v).replace("|", "/")

        keys = list(rows[0].keys())
        table = ["| " + " | ".join(labels.get(k, k) for k in keys) + " |", "| " + " | ".join(["---"] * len(keys)) + " |"]
        table += ["| " + " | ".join(fmt(r.get(k)) for k in keys) + " |" for r in rows[:20]]
        more = f"\n\nMenampilkan 20 dari {len(rows)} baris." if len(rows) > 20 else ""
        return f"Berikut data untuk **\"{req.query}\"** ({len(rows)} baris, sesuai hak akses Anda):\n\n" + "\n".join(table) + more

    @classmethod
    def _build_widget_payload(cls, output: AIReasoningOutput) -> Dict[str, Any]:
        """Format payload ramah widget frontend."""
        return {
            "headline": output.summary_headline,
            "answer": output.conversational_answer,
            "citations_count": len(output.regulatory_citations),
            "quick_wins_count": len(output.action_plan.quick_wins),
            "has_warnings": len(output.problem_identification) > 0
        }
