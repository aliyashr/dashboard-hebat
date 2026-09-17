const BASE_URL = 'http://localhost:5000/api';
const TARGET_PROPOSAL_ID = 'b2a1b088-070d-47da-855d-1b9e9c8d31fa'; // Ganti dengan ID Proposal kamu!

// Fungsi bantuan untuk memberi jeda waktu
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function runTests() {
  console.log('');
  console.log('🚀 MEMULAI AUTOMATED API TESTING (VERBOSE MODE)');
  console.log('\n');
  
  let token = '';
  let programId = '';

  try {

    // 1. LOGIN

    console.log('⏳ [1/6] MELAKUKAN LOGIN...');
    console.log('   => POST /login');
    const loginPayload = { email: 'updater@lpdp.go.id', password: 'updater123' };
    console.log('   => Payload:', loginPayload);
    
    const loginRes = await fetch(`${BASE_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(loginPayload)
    });
    const loginData = await loginRes.json();
    
    console.log(`   <= Status : ${loginRes.status} ${loginRes.ok ? 'OK' : 'ERROR'}`);
    if (!loginRes.ok) throw new Error(loginData.message);
    token = loginData.token;
    console.log(`   <= Token  : ${token.substring(0, 20)}... (berhasil didapatkan)`);
    console.log('--------------------------------------------------\n');
    await sleep(1000); // Jeda 1 detik


    // 2. BUAT PROGRAM BARU

    console.log('⏳ [2/6] MEMBUAT PROGRAM BARU...');
    console.log('   => POST /admin/programs');
    const programPayload = {
      name: "Program Riset E2E Test",
      direktorat: "Fasilitasi Riset",
      sumberDana: "DAPT",
      tahunAnggaran: 2026,
      scheduleMode: "DURASI",
      startDate: "2026-01-01T00:00:00Z",
      stages: [{ stageOrder: 1, durasiHari: 14 }, { stageOrder: 2, durasiHari: 7 }]
    };
    
    const programRes = await fetch(`${BASE_URL}/admin/programs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(programPayload)
    });
    const programData = await programRes.json();
    
    console.log(`   <= Status : ${programRes.status} ${programRes.ok ? 'Created' : 'ERROR'}`);
    if (!programRes.ok) throw new Error(programData.message);
    programId = programData.data.id;
    console.log(`   <= Data   : Program ID [${programId}] berhasil dibuat`);
    console.log('--------------------------------------------------\n');
    await sleep(1000);


    // 3. UPDATE REALISASI TAHAP PROGRAM

    console.log('⏳ [3/6] UPDATE REALISASI TAHAP PROGRAM (STAGE 1)...');
    console.log(`   => PUT /admin/programs/${programId}/stages/1/realisasi`);
    const realisasiPayload = { actualStart: "2026-01-02T10:00:00Z", actualEnd: "2026-01-15T15:00:00Z" };
    console.log('   => Payload:', realisasiPayload);
    
    const realisasiProgRes = await fetch(`${BASE_URL}/admin/programs/${programId}/stages/1/realisasi`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(realisasiPayload)
    });
    const realisasiData = await realisasiProgRes.json();
    
    console.log(`   <= Status   : ${realisasiProgRes.status}`);
    console.log(`   <= Response : ${realisasiData.message}`);
    if (!realisasiProgRes.ok) throw new Error(realisasiData.message);
    console.log('--------------------------------------------------\n');
    await sleep(1000);


    // 4. PINDAH TAHAP PROPOSAL

    console.log(`⏳ [4/6] MEMINDAHKAN TAHAP PROPOSAL...`);
    console.log(`   => PUT /admin/proposals/${TARGET_PROPOSAL_ID}/stage`);
    const stagePayload = { newStageMasterId: 17 };
    console.log('   => Payload:', stagePayload);
    
    const stagePropRes = await fetch(`${BASE_URL}/admin/proposals/${TARGET_PROPOSAL_ID}/stage`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(stagePayload)
    });
    const stageData = await stagePropRes.json();
    
    console.log(`   <= Status   : ${stagePropRes.status}`);
    console.log(`   <= Response : ${stageData.message}`);
    if (!stagePropRes.ok) throw new Error(stageData.message);
    console.log('--------------------------------------------------\n');
    await sleep(1000);


    // 5. UPDATE STATUS DOKUMEN PROGRAM

    console.log('⏳ [5/6] UPDATE STATUS DOKUMEN RAB...');
    console.log(`   => PUT /admin/programs/${programId}/documents/RAB`);
    const docPayload = { status: "REVIEWED", fileUrl: "https://link-google-drive.com/file-rab.pdf" };
    console.log('   => Payload:', docPayload);
    
    const docRes = await fetch(`${BASE_URL}/admin/programs/${programId}/documents/RAB`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(docPayload)
    });
    const docData = await docRes.json();
    
    console.log(`   <= Status   : ${docRes.status}`);
    console.log(`   <= Response : ${docData.message}`);
    if (!docRes.ok) throw new Error(docData.message);
    console.log('--------------------------------------------------\n');
    await sleep(1000);


    // 6. UPDATE STATUS PENCAIRAN

    console.log('⏳ [6/6] UPDATE STATUS PENCAIRAN (TAHAP 1)...');
    console.log(`   => PUT /admin/proposals/${TARGET_PROPOSAL_ID}/pencairan/TAHAP_1`);
    const pencairanPayload = { status: "CAIR_KE_PT", tanggalCair: "2026-03-01T00:00:00Z", catatan: "Transfer sukses" };
    console.log('   => Payload:', pencairanPayload);
    
    const pencairanRes = await fetch(`${BASE_URL}/admin/proposals/${TARGET_PROPOSAL_ID}/pencairan/TAHAP_1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(pencairanPayload)
    });
    const pencairanData = await pencairanRes.json();
    
    console.log(`   <= Status   : ${pencairanRes.status}`);
    console.log(`   <= Response : ${pencairanData.message}`);
    if (!pencairanRes.ok) throw new Error(pencairanData.message);
    console.log('--------------------------------------------------\n');

    console.log('🎉🎉 SEMUA TEST CASE BERHASIL DIEKSEKUSI TANPA ERROR! 🎉🎉');

  } catch (error) {
    console.error(`\n❌ TEST BERHENTI KARENA ERROR:`);
    console.error(`   ${error.message}`);
  }
}

runTests();