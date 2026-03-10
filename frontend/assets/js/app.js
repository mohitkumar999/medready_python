// ==========================================
// HISTORY LOGIC (REAL-TIME SEARCH & FILTERS)
// ==========================================
let currentHistoryData = [];
let activeTimeFilter = 'all'; 

async function saveToHistory(token, bill, uhid, name, dateStr, totalStr) {
    let age = document.getElementById("age").value; let gender = document.getElementById("gender").value; let doctor = document.getElementById("doctor").value;
    let payload = { uhid, token, bill, date: dateStr, name, age, gender, doctor, amount: totalStr, services: billServices };
    await fetch('/api/history', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload) });
}

async function renderHistory() {
    let tb = document.getElementById('historyTableBody'); if(!tb) return;
    try {
        let res = await fetch('/api/history'); 
        currentHistoryData = await res.json();
        applyHistoryFilters();
    } catch(e) {
        console.error("Error loading history:", e);
        tb.innerHTML = '<tr><td colspan="8" class="p-10 text-center text-red-500 font-bold">Error connecting to server.</td></tr>';
    }
}

function setHistoryTimeFilter(filterType) {
    activeTimeFilter = filterType;
    document.querySelectorAll('.hist-time-btn').forEach(btn => {
        btn.classList.remove('bg-white', 'text-gray-800', 'shadow-sm');
        btn.classList.add('text-gray-500');
    });
    let activeBtn = document.getElementById('btn-hist-' + filterType);
    if(activeBtn) {
        activeBtn.classList.remove('text-gray-500');
        activeBtn.classList.add('bg-white', 'text-gray-800', 'shadow-sm');
    }
    if(filterType !== 'custom' && document.getElementById('historyDateFilter')) {
        document.getElementById('historyDateFilter').value = '';
    }
    applyHistoryFilters();
}

function clearHistoryFilters() {
    if(document.getElementById('historySearch')) document.getElementById('historySearch').value = '';
    if(document.getElementById('historyDateFilter')) document.getElementById('historyDateFilter').value = '';
    setHistoryTimeFilter('all');
}

// Safely parse Indian Date (DD/MM/YYYY) without crashing
function parseIndianDate(dateString) {
    if (!dateString) return null;
    try {
        let justDate = dateString.split(',')[0].trim(); 
        let parts = justDate.split('/');
        if (parts.length === 3) {
            let d = parseInt(parts[0]);
            let m = parseInt(parts[1]) - 1; 
            let y = parseInt(parts[2]);
            if (!isNaN(d) && !isNaN(m) && !isNaN(y)) return new Date(y, m, d);
        }
    } catch(e) {}
    return null;
}

function applyHistoryFilters() {
    let tb = document.getElementById('historyTableBody'); if(!tb) return;
    
    let searchQuery = document.getElementById('historySearch') ? document.getElementById('historySearch').value.toLowerCase().trim() : '';
    let customDate = document.getElementById('historyDateFilter') ? document.getElementById('historyDateFilter').value : ''; 
    
    let filtered = currentHistoryData.filter(x => {
        // 1. Text Search Filter
        let searchMatch = true;
        if (searchQuery) {
            let combinedStr = `${x.name||''} ${x.bill||''} ${x.token||''} ${x.uhid||''} ${x.doctor||''}`.toLowerCase();
            searchMatch = combinedStr.includes(searchQuery);
        }
        if (!searchMatch) return false;

        // 2. Safe Date Filter
        let rowDate = parseIndianDate(x.date);
        
        // If date is completely corrupted, show it in 'all', but hide in specific time filters
        if (!rowDate && activeTimeFilter !== 'all') return false;
        
        if (rowDate) {
            let today = new Date();
            today.setHours(0,0,0,0);

            if (activeTimeFilter === 'today') {
                if (rowDate.getTime() !== today.getTime()) return false;
            } 
            else if (activeTimeFilter === 'week') {
                let diffTime = today - rowDate;
                let diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
                if (diffDays > 7 || diffDays < 0) return false;
            } 
            else if (activeTimeFilter === 'month') {
                if (rowDate.getMonth() !== today.getMonth() || rowDate.getFullYear() !== today.getFullYear()) return false;
            } 
            else if (activeTimeFilter === 'year') {
                if (rowDate.getFullYear() !== today.getFullYear()) return false;
            } 
            else if (activeTimeFilter === 'custom' && customDate) {
                let cParts = customDate.split('-'); // HTML gives YYYY-MM-DD
                let formattedFilterDate = `${cParts[2]}/${cParts[1]}/${cParts[0]}`; // Convert to DD/MM/YYYY
                let dbDateStr = x.date.split(',')[0].trim();
                if (dbDateStr !== formattedFilterDate) return false;
            }
        }
        return true;
    });

    // Render results
    if(!filtered.length) {
        tb.innerHTML = '<tr><td colspan="8" class="p-10 text-center text-gray-500 font-bold text-lg">No records match your search or filter.</td></tr>';
        if(document.getElementById('histShowCount')) document.getElementById('histShowCount').innerText = 0;
        if(document.getElementById('histTotalAmount')) document.getElementById('histTotalAmount').innerText = '₹0.00';
        return; 
    }
    
    let html=''; let count = 1; let totalAmt = 0;
    
    filtered.forEach(x => {
        let amt = parseFloat(x.amount) || 0;
        totalAmt += amt;
        
        html+=`<tr class="hover:bg-blue-50 transition-colors group">
            <td class="p-4 border-r border-gray-100 text-center font-bold text-gray-400">${count++}</td>
            <td class="p-4 border-r border-gray-100 text-gray-600 font-medium text-sm whitespace-nowrap">${x.date || '-'}</td>
            <td class="p-4 border-r border-gray-100 text-center font-extrabold text-green-600 text-lg">${x.token || '-'}</td>
            <td class="p-4 border-r border-gray-100 font-bold text-gray-500 text-xs tracking-wider uppercase">${x.uhid ? 'UHID-'+x.uhid : '-'}</td>
            <td class="p-4 border-r border-gray-100 font-bold text-blue-700 text-sm whitespace-nowrap">${x.bill || '-'}</td>
            <td class="p-4 border-r border-gray-100 font-bold text-gray-800 text-base">${x.name || '-'}</td>
            <td class="p-4 border-r border-gray-100 font-extrabold text-green-700 text-lg">₹${amt.toFixed(2)}</td>
            <td class="p-4 text-center whitespace-nowrap">
                <button onclick="editHistoryRecord('${x.bill}')" class="text-blue-600 font-bold hover:text-blue-800 mr-4 transition-colors">Edit</button>
                <button onclick="deleteHistoryRecord('${x.bill}')" class="text-red-500 font-bold hover:text-red-700 transition-colors">Delete</button>
            </td>
        </tr>`;
    });
    
    tb.innerHTML = html;
    
    if(document.getElementById('histShowCount')) document.getElementById('histShowCount').innerText = filtered.length;
    if(document.getElementById('histTotalAmount')) document.getElementById('histTotalAmount').innerText = '₹' + totalAmt.toFixed(2);
}

async function deleteHistoryRecord(billNo) {
    if(confirm(`Are you sure you want to delete Bill No: ${billNo}?`)) {
        await fetch('/api/history', { method: 'DELETE', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({bill: billNo}) });
        renderHistory(); updateTodayTokensList();
    }
}

async function editHistoryRecord(billNo) {
    let record = currentHistoryData.find(h => h.bill === billNo);
    if(record) {
        await navigate('reception_bill');
        setTimeout(() => {
            document.getElementById("uhid").value = record.uhid || ''; 
            document.getElementById("tokenNo").value = record.token || ''; 
            document.getElementById("billNo").value = record.bill || '';
            document.getElementById("name").value = record.name || ''; 
            document.getElementById("age").value = record.age || '';
            document.getElementById("gender").value = record.gender || ''; 
            document.getElementById("doctor").value = record.doctor || '';
            billServices = record.services || [];
            renderServices(); updatePreview();
        }, 150);
    }
}
// ==========================================
// GLOBAL VARIABLES & API HELPERS
// ==========================================
let billServices = []; let rxMedicines = []; let rxInvestigations = [];
let masterDoctors = []; let masterServices = []; let masterMedicines = []; 
let masterInvestigations = []; let masterComplaints = []; let masterDiagnoses = []; 
let serviceRatePresets = {}; 

let currentEditDocIndex = -1; let currentEditServIndex = -1;
let currentEditMedIndex = -1; let currentEditInvIndex = -1;
let currentEditCompIndex = -1; let currentEditDiagIndex = -1;

async function apiGet(key) {
    try { let res = await fetch('/api/data/' + key); let data = await res.json(); return data.value; } 
    catch(e) { return null; }
}

async function apiSet(key, value) {
    await fetch('/api/data/' + key, { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({value: value}) });
}

// ==========================================
// NAVIGATION SYSTEM
// ==========================================
async function navigate(pageName) {
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('bg-gray-800', 'text-blue-400', 'border-blue-400');
        btn.classList.add('text-gray-300', 'border-transparent');
    });
    let activeBtn = document.getElementById(`nav-${pageName}`);
    if(activeBtn) {
        activeBtn.classList.remove('text-gray-300', 'border-transparent');
        activeBtn.classList.add('bg-gray-800', 'text-blue-400', 'border-blue-400');
    }

    try {
        const response = await fetch(`pages/${pageName}.html`);
        if (!response.ok) throw new Error("Page not found");
        document.getElementById('app-content').innerHTML = await response.text();
        setTimeout(() => initPageLogic(pageName), 50);
    } catch (err) {
        document.getElementById('app-content').innerHTML = `<h2 class="p-6 text-red-500">Error loading page. Ensure Python server is running.</h2>`;
    }
}

async function initPageLogic(page) {
    await loadMasters(); 

    if (page === 'dashboard') { await renderDashboard(); }
    else if (page === 'reception_bill') {
        await loadSettingsToUI('bill');
        if(!document.getElementById("billNo").value) {
            await loadNewBillDefaults(); renderServices(); updatePreview();
        }
    } 
    else if (page === 'doctor_rx') {
        await loadSettingsToUI('rx');
        document.getElementById("rxDate").valueAsDate = new Date();
        updateTodayTokensList(); renderRxLists(); updateRxPreview();
    }
    else if (page === 'emr') { /* Setup completed on search */ }
    else if (page === 'history') { renderHistory(); }
    else if (page === 'settings') {
        populateSettingsForm(); renderMasters(); switchSettingsTab('tab-hospital'); 
    }
}

window.onload = () => navigate('dashboard'); // Start on dashboard

// ==========================================
// DASHBOARD LOGIC
// ==========================================

async function renderDashboard() {
    try {
        let res = await fetch('/api/history'); 
        let history = await res.json();
        
        let todayDate = new Date();
        let currentMonth = todayDate.getMonth();
        let currentYear = todayDate.getFullYear();

        // Safely construct today's date exactly as it saves in the database (DD/MM/YYYY)
        let pad = (n) => String(n).padStart(2, '0');
        let todayStr = `${pad(todayDate.getDate())}/${pad(todayDate.getMonth() + 1)}/${todayDate.getFullYear()}`;

        let todayRev = 0; let monthlyRev = 0; let todayPat = 0; let totServ = 0;
        let recentHtml = ''; let count = 0;

        history.forEach(h => {
            if (!h.date) return;

            // Split "10/03/2026, 2:50 pm" into Date and Time
            let dateParts = h.date.split(', ');
            let dStr = dateParts[0]; // "10/03/2026"
            let tStr = dateParts[1] || ''; // "2:50 pm"
            let amt = parseFloat(h.amount) || 0;

            // Manually parse DD/MM/YYYY for accurate monthly calculations
            let dParts = dStr.split('/');
            if (dParts.length === 3) {
                let hMonth = parseInt(dParts[1]) - 1; // Javascript months are 0-indexed
                let hYear = parseInt(dParts[2]);

                // Accumulate Monthly
                if (hMonth === currentMonth && hYear === currentYear) {
                    monthlyRev += amt;
                    if (h.services) totServ += h.services.length;
                }
            }

            // Accumulate Today
            if (dStr === todayStr) {
                todayRev += amt;
                todayPat += 1;
                // Build Recent Table (Max 10)
                if (count < 10) {
                    recentHtml += `
                        <tr class="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                            <td class="p-4 text-gray-500 text-xs font-bold">${tStr}</td>
                            <td class="p-4 font-extrabold text-gray-800">
                                <span class="text-xs text-gray-400 font-bold uppercase tracking-wider block mb-0.5">UHID-${h.uhid || '-'}</span>
                                ${h.name}
                            </td>
                            <td class="p-4 text-indigo-600 font-bold text-xs uppercase tracking-wider">Dr. ${h.doctor}</td>
                            <td class="p-4 font-bold text-green-600 text-lg">₹${amt.toFixed(2)}</td>
                        </tr>`;
                    count++;
                }
            }
        });

        if (recentHtml === '') {
            recentHtml = '<tr><td colspan="4" class="p-8 text-center text-gray-400 font-medium">No patients registered today yet.</td></tr>';
        }

        // Update the screen UI
        if(document.getElementById('dash-revenue')) {
            document.getElementById('dash-revenue').innerText = todayRev.toFixed(2);
            document.getElementById('dash-patients').innerText = todayPat;
            document.getElementById('dash-monthly-revenue').innerText = monthlyRev.toFixed(2);
            document.getElementById('dash-services').innerText = totServ;
            document.getElementById('dash-recent-table').innerHTML = recentHtml;
        }

    } catch (err) {
        console.error("Dashboard Error:", err);
        if(document.getElementById('dash-recent-table')) {
            document.getElementById('dash-recent-table').innerHTML = '<tr><td colspan="4" class="p-8 text-center text-red-500 font-bold">Error loading dashboard data. Check server connection.</td></tr>';
        }
    }
}
// ==========================================
// EMR TIMELINE LOGIC
// ==========================================

async function searchEMR() {
    let q = document.getElementById("emrSearchInput").value.trim().toLowerCase();
    if(!q) return;
    
    document.getElementById("emrStatusMsg").innerText = "Searching...";
    document.getElementById("emrTimelineFeed").innerHTML = "";

    try {
        // Fetch BOTH History (Bills) and Prescriptions (Rx)
        let [resHist, resRx] = await Promise.all([
            fetch('/api/history'),
            fetch('/api/prescriptions')
        ]);

        let history = await resHist.json();
        let rx_history = await resRx.json();
        
        // Filter matches from both databases
        let matchBills = history.filter(b => (b.uhid && b.uhid.toString().toLowerCase().includes(q)) || (b.name && b.name.toLowerCase().includes(q)));
        let matchRx = rx_history.filter(rx => (rx.uhid && rx.uhid.toString().toLowerCase().includes(q)) || (rx.patient_name && rx.patient_name.toLowerCase().includes(q)));
        
        if(matchBills.length === 0 && matchRx.length === 0) {
            document.getElementById("emrStatusMsg").innerText = "No medical or billing records found for this patient.";
            document.getElementById("emrPatientHeader").classList.add("hidden");
            return;
        }

        // Combine them into one timeline array
        let combined = [];
        matchBills.forEach(b => combined.push({ type: 'bill', dateObj: new Date(b.date), data: b }));
        matchRx.forEach(rx => combined.push({ type: 'rx', dateObj: new Date(rx.date), data: rx }));

        // Sort by Date (Newest first)
        combined.sort((a,b) => b.dateObj - a.dateObj);

        // Show the Patient Header
        let topRecord = matchRx.length > 0 ? matchRx[0] : matchBills[0];
        document.getElementById("emrPatientHeader").classList.remove("hidden");
        document.getElementById("emrUhidDisplay").innerText = topRecord.uhid || 'Unknown';
        document.getElementById("emrNameDisplay").innerText = topRecord.patient_name || topRecord.name;
        document.getElementById("emrStatusMsg").innerText = `Found ${matchRx.length} Prescriptions & ${matchBills.length} Bills.`;

        // Render the Timeline Cards
        let html = '';
        combined.forEach(item => {
            if(item.type === 'rx') {
                let rx = item.data;
                let v = rx.vitals || {}; let meds = rx.medicines || []; let invs = rx.investigations || [];
                let vStr = [];
                if(v.bp) vStr.push(`BP: ${v.bp}`); if(v.wt) vStr.push(`Wt: ${v.wt}kg`); if(v.temp) vStr.push(`Temp: ${v.temp}°F`);
                
                let mHtml = meds.map(m => `<li><span class="font-semibold">${m.name}</span> <span class="text-gray-500 text-xs">(${m.dosage || ''} ${m.days ? '- '+m.days+' Days' : ''})</span></li>`).join('');
                let iHtml = invs.map(i => `<li>${i}</li>`).join('');

                html += `
                <div class="relative pl-8 pb-8 border-l-2 border-indigo-200">
                    <div class="absolute w-4 h-4 bg-indigo-500 rounded-full -left-[9px] top-0 border-4 border-white"></div>
                    <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-200">
                        <div class="flex justify-between items-center border-b pb-2 mb-3">
                            <div>
                                <span class="font-bold text-indigo-800">${rx.date}</span>
                                <span class="ml-2 text-[10px] bg-indigo-100 text-indigo-700 px-2 py-1 rounded-full font-bold uppercase tracking-wider">Prescription</span>
                            </div>
                            <span class="text-xs font-bold text-gray-500 uppercase tracking-wider">Dr. ${rx.doctor}</span>
                        </div>
                        ${vStr.length ? `<p class="text-sm text-gray-600 mb-2"><b>Vitals:</b> ${vStr.join(' | ')}</p>` : ''}
                        ${rx.complaint ? `<p class="text-sm text-gray-600 mb-2"><b>C/O:</b> ${rx.complaint}</p>` : ''}
                        ${rx.diagnosis ? `<p class="text-sm text-gray-800 font-semibold mb-3"><b>Diagnosis:</b> ${rx.diagnosis}</p>` : ''}
                        
                        ${meds.length ? `<div class="mt-3 bg-green-50 p-3 rounded-xl border border-green-100"><p class="text-xs font-bold text-green-800 uppercase mb-1">Medicines</p><ul class="list-disc pl-4 text-sm text-gray-700">${mHtml}</ul></div>` : ''}
                        ${invs.length ? `<div class="mt-2 bg-yellow-50 p-3 rounded-xl border border-yellow-100"><p class="text-xs font-bold text-yellow-800 uppercase mb-1">Investigations</p><ul class="list-disc pl-4 text-sm text-gray-700">${iHtml}</ul></div>` : ''}
                    </div>
                </div>`;
            } else {
                let b = item.data;
                let srvs = b.services || [];
                let sHtml = srvs.map(s => `${s.name}`).join(', ');
                
                html += `
                <div class="relative pl-8 pb-8 border-l-2 border-blue-200">
                    <div class="absolute w-4 h-4 bg-blue-500 rounded-full -left-[9px] top-0 border-4 border-white"></div>
                    <div class="bg-white p-5 rounded-2xl shadow-sm border border-gray-200">
                        <div class="flex justify-between items-center border-b pb-2 mb-3">
                            <div>
                                <span class="font-bold text-blue-800">${b.date}</span>
                                <span class="ml-2 text-[10px] bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-bold uppercase tracking-wider">Billing</span>
                            </div>
                            <span class="text-xs font-bold text-green-600 uppercase tracking-wider">Paid: ₹${b.amount}</span>
                        </div>
                        <p class="text-sm text-gray-600"><b>Services Billed:</b> ${sHtml || 'None'}</p>
                        <p class="text-xs text-gray-400 mt-2">Bill No: ${b.bill}</p>
                    </div>
                </div>`;
            }
        });
        document.getElementById("emrTimelineFeed").innerHTML = html;

    } catch (e) {
        console.error(e);
        document.getElementById("emrStatusMsg").innerText = "Error fetching records. Make sure the backend is running.";
    }
}

// ==========================================
// AUTO-GENERATION UTILS
// ==========================================
function setCurrentDateTime(elementId) {
    let now = new Date(); let pad = (n) => String(n).padStart(2, '0');
    let str = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
    if(document.getElementById(elementId)) document.getElementById(elementId).value = str;
}

async function getNextTokenNo() {
    let today = new Date().toLocaleDateString('en-IN');
    let savedDate = await apiGet('tokenDate');
    let lastToken = parseInt(await apiGet('lastTokenNo')) || 0;
    if (savedDate !== today) { lastToken = 0; await apiSet('tokenDate', today); }
    return lastToken + 1;
}

async function loadNewBillDefaults() {
    document.getElementById("tokenNo").value = await getNextTokenNo(); 
    let lastBill = parseInt(await apiGet('lastBillNo')) || 1000;
    document.getElementById("billNo").value = "AH-" + (lastBill + 1);
    let lastUhid = parseInt(await apiGet('lastUhidSeq')) || 1000;
    document.getElementById("uhid").value = (lastUhid + 1);
    setCurrentDateTime('billDateTime'); 
}

function updateDataLists() {
    let dList = document.getElementById("doctorList"); let depList = document.getElementById("deptList"); 
    let sList = document.getElementById("serviceList"); let mList = document.getElementById("medList");
    let iList = document.getElementById("invList"); let cList = document.getElementById("complaintList");
    let diagList = document.getElementById("diagnosisList");
    
    if(dList) dList.innerHTML = ""; if(depList) depList.innerHTML = ""; 
    if(sList) sList.innerHTML = ""; if(mList) mList.innerHTML = "";
    if(iList) iList.innerHTML = ""; if(cList) cList.innerHTML = ""; if(diagList) diagList.innerHTML = "";
    
    serviceRatePresets = {}; let uniqueDepts = new Set();

    let docSelects = [document.getElementById("doctor"), document.getElementById("rxDoctor")];
    let deptSelects = [document.getElementById("dept")];
    let servSelects = [document.getElementById("serviceName")];

    let docHtml = '<option value="">-- Select Doctor --</option>';
    masterDoctors.forEach(d => { docHtml += `<option value="${d.name}">${d.name}</option>`; if(d.dept) uniqueDepts.add(d.dept); });
    let deptHtml = '<option value="">-- Select Department --</option>';
    uniqueDepts.forEach(dept => { deptHtml += `<option value="${dept}">${dept}</option>`; });
    let servHtml = '<option value="">-- Select Service --</option>';
    masterServices.forEach(s => { servHtml += `<option value="${s.name}">${s.name} (₹${s.rate})</option>`; serviceRatePresets[s.name] = s.rate; });

    masterMedicines.forEach(m => { if(mList) mList.innerHTML += `<option value="${m.name}">`; });
    masterInvestigations.forEach(inv => { if(iList) iList.innerHTML += `<option value="${inv.name}">`; });
    masterComplaints.forEach(c => { if(cList) cList.innerHTML += `<option value="${c.name}">`; });
    masterDiagnoses.forEach(d => { if(diagList) diagList.innerHTML += `<option value="${d.name}">`; });

    docSelects.forEach(el => { if(el) el.innerHTML = docHtml; });
    deptSelects.forEach(el => { if(el) el.innerHTML = deptHtml; });
    servSelects.forEach(el => { if(el) el.innerHTML = servHtml; });
}

async function loadMasters() {
    let d = await apiGet('masterDoctors'); let s = await apiGet('masterServices');
    let m = await apiGet('masterMedicines'); let i = await apiGet('masterInvestigations');
    let c = await apiGet('masterComplaints'); let diag = await apiGet('masterDiagnoses');
    
    masterDoctors = d ? d : [{name: "Dr. A. Sharma", dept: "General Medicine"}];
    masterServices = s ? s : [{name: "OPD Consultation", rate: 500}];
    masterMedicines = m ? m : [{name: "Paracetamol 500mg"}];
    masterInvestigations = i ? i : [{name: "Complete Blood Count (CBC)"}];
    masterComplaints = c ? c : [{name: "Fever for 3 days"}];
    masterDiagnoses = diag ? diag : [{name: "Viral Fever"}];
    updateDataLists();
}

async function saveMasters() {
    await apiSet('masterDoctors', masterDoctors); await apiSet('masterServices', masterServices);
    await apiSet('masterMedicines', masterMedicines); await apiSet('masterInvestigations', masterInvestigations);
    await apiSet('masterComplaints', masterComplaints); await apiSet('masterDiagnoses', masterDiagnoses);
    updateDataLists(); renderMasters();
}

function generatePDF(elementId, filename) {
    const el = document.getElementById(elementId); el.style.margin = '0'; el.style.padding = '10mm';
    html2pdf().set({ margin: 0, filename: filename, image: { type: 'jpeg', quality: 0.98 }, html2canvas: { scale: 2 }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' } }).from(el).save().then(() => el.style.margin = 'auto');
}

// ==========================================
// BILLING LOGIC
// ==========================================
function autoFillRate() {
    let sName = document.getElementById("serviceName").value;
    if(serviceRatePresets[sName] !== undefined) document.getElementById("serviceRate").value = serviceRatePresets[sName];
}
function addService() {
    let name = document.getElementById("serviceName").value;
    let qty = parseFloat(document.getElementById("serviceQty").value) || 1;
    let rate = parseFloat(document.getElementById("serviceRate").value) || 0;
    let disc = parseFloat(document.getElementById("serviceDisc").value) || 0;
    if(!name) return;
    billServices.push({ name, qty, rate, amount: rate*qty, disc, net: (rate*qty)-disc });
    document.getElementById("serviceName").value=''; document.getElementById("serviceQty").value='1'; document.getElementById("serviceRate").value=''; document.getElementById("serviceDisc").value='';
    renderServices(); updatePreview();
}
function removeService(index) { billServices.splice(index, 1); renderServices(); updatePreview(); }
function renderServices() {
    let h = '';
    billServices.forEach((s, i) => { h += `<tr class="border-b"><td class="p-1">${s.name}</td><td class="p-1 text-center">${s.qty}</td><td class="p-1 text-center">₹${s.rate}</td><td class="p-1 text-center">₹${s.net}</td><td class="p-1 text-center"><button onclick="removeService(${i})" class="text-red-600 font-bold">X</button></td></tr>`; });
    if(document.getElementById("serviceEntryList")) document.getElementById("serviceEntryList").innerHTML = h;
}
function updatePreview() {
    if(!document.getElementById("pBill")) return;
    let token = document.getElementById("tokenNo").value; let bill = document.getElementById("billNo").value; 
    let uhid = document.getElementById("uhid").value; let name = document.getElementById("name").value;
    let age = document.getElementById("age").value; let gender = document.getElementById("gender").value;
    let ageSexStr = (age && gender) ? `${age} Yrs / ${gender}` : (age ? `${age} Yrs` : gender);
    
    document.getElementById("pToken").innerText = token; document.getElementById("pBill").innerText = bill; document.getElementById("pUhid").innerText = uhid;
    document.getElementById("pName").innerText = name; document.getElementById("pAge").innerText = ageSexStr; document.getElementById("pMobile").innerText = document.getElementById("mobile").value;
    document.getElementById("pGuardian").innerText = document.getElementById("guardian").value;
    
    let docObj = masterDoctors.find(d => d.name === document.getElementById("doctor").value);
    if(docObj && docObj.dept && !document.getElementById("dept").value) document.getElementById("dept").value = docObj.dept;
    document.getElementById("pDoctor").innerText = document.getElementById("doctor").value; document.getElementById("pDept").innerText = document.getElementById("dept").value;
    
    let dt = document.getElementById("billDateTime").value;
    document.getElementById("date").innerText = (dt ? new Date(dt) : new Date()).toLocaleString('en-IN', {day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true});

    let ph = ''; let gTot = 0; let gDisc = 0; let gNet = 0;
    if(billServices.length === 0) ph = `<tr><td colspan="6" class="text-gray-400 py-4">No services added yet.</td></tr>`;
    else billServices.forEach(s => { gTot+=s.amount; gDisc+=s.disc; gNet+=s.net; ph+=`<tr><td class="text-left">${s.name}</td><td>${s.qty}</td><td>${s.rate}</td><td>${s.amount}</td><td>${s.disc}</td><td>${s.net}</td></tr>`; });
    
    document.getElementById("pServicesTableBody").innerHTML = ph; document.getElementById("pTotal").innerText = gTot.toFixed(2); document.getElementById("pDiscShow").innerText = gDisc.toFixed(2); document.getElementById("pReceived").innerText = gNet.toFixed(2); 
    document.getElementById("pWords").innerText = "Rupees " + gNet + " Only"; 
    document.getElementById("qrcode").innerHTML = "";
    if(name || bill || gNet > 0) new QRCode(document.getElementById("qrcode"), { text: `Patient:${name} | Bill:${bill} | Amt:Rs.${gNet}`, width: 80, height: 80 });
}

async function validateAndProcessBill(action) {
    let t = document.getElementById("tokenNo").value; let b = document.getElementById("billNo").value; let u = document.getElementById("uhid").value;
    let name = document.getElementById("name").value.trim(); let age = document.getElementById("age").value; let gender = document.getElementById("gender").value;
    let mobile = document.getElementById("mobile").value.trim(); let doctor = document.getElementById("doctor").value; let dept = document.getElementById("dept").value;

    if(!name) return alert("Patient Name is required."); if(!age || age <= 0) return alert("Valid Age is required.");
    if(!gender) return alert("Gender is required."); if(mobile.length !== 10) return alert("Mobile number must be exactly 10 digits.");
    if(!doctor) return alert("Consultant Doctor is required."); if(!dept) return alert("Department is required.");
    if(billServices.length === 0) return alert("Please add at least one service.");
    
    await saveToHistory(t, b, u, name, document.getElementById("date").innerText, document.getElementById("pReceived").innerText);
    
    let bNum = parseInt(b.replace("AH-", "")); let lastBill = parseInt(await apiGet('lastBillNo')) || 1000;
    if (bNum > lastBill) await apiSet('lastBillNo', bNum); 
    let uNum = parseInt(u); let lastUhid = parseInt(await apiGet('lastUhidSeq')) || 1000;
    if (uNum > lastUhid) await apiSet('lastUhidSeq', uNum); 
    let tNum = parseInt(t); let lastToken = parseInt(await apiGet('lastTokenNo')) || 0;
    if (tNum > lastToken) { await apiSet('lastTokenNo', tNum); let today = new Date().toLocaleDateString('en-IN'); await apiSet('tokenDate', today); }

    if (action === 'print') window.print(); else generatePDF('printArea', `Bill_${b}_${name}.pdf`);
}

async function resetBillFields() {
    ['name', 'age', 'gender', 'mobile', 'guardian', 'doctor', 'dept'].forEach(id => document.getElementById(id).value = '');
    billServices = []; renderServices(); await loadNewBillDefaults(); updatePreview();
}

// ==========================================
// RX LOGIC
// ==========================================
async function updateTodayTokensList() {
    let res = await fetch('/api/history'); let history = await res.json();
    let dl = document.getElementById("todayTokens"); if(!dl) return;
    dl.innerHTML = ""; history.forEach(x => { if(x.token && x.name) dl.innerHTML += `<option value="${x.token}">${x.name} (Bill: ${x.bill})</option>`; });
}

async function fetchPatientByToken() {
    let tVal = document.getElementById("rxToken").value; if(!tVal) return;
    let res = await fetch('/api/history'); let history = await res.json();
    let patient = history.find(h => h.token == tVal);
    if(patient) {
        document.getElementById("rxUhid").value = patient.uhid||''; 
        document.getElementById("rxName").value = patient.name||''; document.getElementById("rxAge").value = patient.age||'';
        document.getElementById("rxGender").value = patient.gender||''; document.getElementById("rxDoctor").value = patient.doctor||'';
        updateRxPreview();
    }
}

function addMedicine() {
    let name = document.getElementById("medName").value.trim(); if(!name) return;
    let nArr = [];
    if(document.getElementById("medInstruction").value) nArr.push(document.getElementById("medInstruction").value);
    if(document.getElementById("medNotes").value.trim()) nArr.push(document.getElementById("medNotes").value.trim());
    rxMedicines.push({ name, dosage: document.getElementById("medDosage").value, days: document.getElementById("medDays").value.trim(), notes: nArr.join(" | ") });
    ['medName', 'medDosage', 'medDays', 'medInstruction', 'medNotes'].forEach(id => document.getElementById(id).value='');
    renderRxLists(); updateRxPreview();
}
function removeMedicine(i) { rxMedicines.splice(i, 1); renderRxLists(); updateRxPreview(); }
function addInvestigation() {
    let n = document.getElementById("invName").value.trim(); if(!n) return;
    rxInvestigations.push(n); document.getElementById("invName").value=''; renderRxLists(); updateRxPreview();
}
function removeInvestigation(i) { rxInvestigations.splice(i, 1); renderRxLists(); updateRxPreview(); }

function renderRxLists() {
    if(!document.getElementById("medEntryList")) return;
    let m='', i='';
    rxMedicines.forEach((x, idx) => m += `<li><b>${x.name}</b> ${x.dosage ? '<span class="text-blue-800">['+x.dosage+']</span>' : ''} <button onclick="removeMedicine(${idx})" class="text-red-500 ml-2 font-bold">x</button></li>`);
    rxInvestigations.forEach((x, idx) => i += `<li>${x} <button onclick="removeInvestigation(${idx})" class="text-red-500 ml-2 font-bold">x</button></li>`);
    document.getElementById("medEntryList").innerHTML = m; document.getElementById("invEntryList").innerHTML = i;
}
function updateRxPreview() {
    if(!document.getElementById("pRxName")) return;
    document.getElementById("pRxToken").innerText = document.getElementById("rxToken").value;
    let age = document.getElementById("rxAge").value; let gen = document.getElementById("rxGender").value;
    document.getElementById("pRxName").innerText = document.getElementById("rxName").value;
    document.getElementById("pRxAgeSex").innerText = (age && gen) ? `${age} Yrs / ${gen}` : (age ? `${age} Yrs` : gen);
    let dt = document.getElementById("rxDate").value; document.getElementById("pRxDate").innerText = dt ? new Date(dt).toLocaleDateString('en-IN') : '';
    document.getElementById("pRxDoctorFooter").innerText = document.getElementById("rxDoctor").value || "Doctor Signature";

    let bp = document.getElementById("rxBp").value; let wt = document.getElementById("rxWeight").value; let tmp = document.getElementById("rxTemp").value;
    let vArr=[]; if(bp) vArr.push(`BP: ${bp}`); if(wt) vArr.push(`Wt: ${wt}kg`); if(tmp) vArr.push(`Temp: ${tmp}`);
    document.getElementById("pRxVitals").innerText = vArr.join(' | '); document.getElementById("pRxVitalsBox").style.display = vArr.length ? "block" : "none";
    
    let comp = document.getElementById("rxComplaint").value;
    document.getElementById("pRxComplaint").innerText = comp; document.getElementById("pRxComplaintBox").style.display = comp ? "block" : "none";
    
    let diag = document.getElementById("rxDiagnosis").value;
    document.getElementById("pRxDiagnosis").innerText = diag; document.getElementById("pRxDiagnosisBox").style.display = diag ? "block" : "none";

    let pMed = '';
    rxMedicines.forEach((m, i) => {
        let det=[]; if(m.dosage) det.push(`<b>${m.dosage}</b>`); if(m.days) det.push(`For ${m.days} Days`); if(m.notes) det.push(`(${m.notes})`);
        pMed += `<div class="rx-item"><span class="rx-item-name">${i+1}. ${m.name}</span>${det.length ? `<div class="rx-item-details">${det.join(' &nbsp;|&nbsp; ')}</div>`:''}</div>`;
    });
    document.getElementById("pRxMedicinesList").innerHTML = pMed;

    let pInv = ''; rxInvestigations.forEach(x => pInv += `<li>${x}</li>`);
    document.getElementById("pRxInvestigationsList").innerHTML = pInv; document.getElementById("pRxInvBox").style.display = rxInvestigations.length ? "block" : "none";
}

async function validateAndProcessRx(action) {
    let n = document.getElementById("rxName").value.trim(); 
    let age = document.getElementById("rxAge").value; let gen = document.getElementById("rxGender").value; let doc = document.getElementById("rxDoctor").value;
    if(!n) return alert("Patient Name is required!"); if(!age) return alert("Age is required!");
    if(!gen) return alert("Gender is required!"); if(!doc) return alert("Consultant Doctor is required!");

    // Save Prescription to Database for EMR Timeline
    let rxData = {
        token: document.getElementById("rxToken").value,
        uhid: document.getElementById("rxUhid").value || `TEMP-${Date.now()}`,
        patient_name: n,
        date: new Date().toLocaleString('en-IN'),
        doctor: doc,
        vitals: {bp: document.getElementById("rxBp").value, wt: document.getElementById("rxWeight").value, temp: document.getElementById("rxTemp").value},
        complaint: document.getElementById("rxComplaint").value,
        diagnosis: document.getElementById("rxDiagnosis").value,
        medicines: rxMedicines,
        investigations: rxInvestigations
    };
    await fetch('/api/prescriptions', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(rxData) });

    if (action === 'print') window.print(); else generatePDF('printRxArea', `Rx_${n}.pdf`);
}

function resetRxFields() {
    ['rxUhid','rxToken','rxName','rxAge','rxGender','rxDoctor','rxBp','rxWeight','rxTemp','rxComplaint','rxDiagnosis','medName','medDosage','medDays','medInstruction','medNotes','invName'].forEach(id => document.getElementById(id).value='');
    rxMedicines=[]; rxInvestigations=[]; document.getElementById("rxDate").valueAsDate = new Date(); renderRxLists(); updateRxPreview();
}

function applyHistoryFilters() {
    let tb = document.getElementById('historyTableBody'); if(!tb) return;
    
    let searchQuery = document.getElementById('historySearch') ? document.getElementById('historySearch').value.toLowerCase().trim() : '';
    let customDate = document.getElementById('historyDateFilter') ? document.getElementById('historyDateFilter').value : ''; 
    
    let filtered = currentHistoryData.filter(x => {
        let searchMatch = true;
        if (searchQuery) {
            let combinedStr = `${x.name} ${x.bill} ${x.token} uhid-${x.uhid} ${x.uhid} ${x.doctor}`.toLowerCase();
            searchMatch = combinedStr.includes(searchQuery);
        }
        if (!searchMatch) return false;

        if (!x.date) return false;
        let dbDateStr = x.date.split(',')[0].trim(); 
        let parts = dbDateStr.split('/');
        if (parts.length !== 3) return false;
        
        let d = parseInt(parts[0]);
        let m = parseInt(parts[1]) - 1; 
        let y = parseInt(parts[2]);
        let rowDate = new Date(y, m, d);
        
        let today = new Date();
        today.setHours(0,0,0,0);

        if (activeTimeFilter === 'today') {
            if (rowDate.getTime() !== today.getTime()) return false;
        } 
        else if (activeTimeFilter === 'week') {
            let diffTime = Math.abs(today - rowDate);
            let diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
            if (diffDays > 7 || rowDate > today) return false;
        } 
        else if (activeTimeFilter === 'month') {
            if (rowDate.getMonth() !== today.getMonth() || rowDate.getFullYear() !== today.getFullYear()) return false;
        } 
        else if (activeTimeFilter === 'year') {
            if (rowDate.getFullYear() !== today.getFullYear()) return false;
        } 
        else if (activeTimeFilter === 'custom') {
            if (!customDate) return true; 
            let cParts = customDate.split('-'); 
            let formattedFilterDate = `${cParts[2]}/${cParts[1]}/${cParts[0]}`;
            if (dbDateStr !== formattedFilterDate) return false;
        }
        return true;
    });

    if(!filtered.length) {
        tb.innerHTML = '<tr><td colspan="8" class="p-10 text-center text-gray-500 font-bold text-lg">No records match your search or filter.</td></tr>';
        if(document.getElementById('histShowCount')) document.getElementById('histShowCount').innerText = 0;
        if(document.getElementById('histTotalAmount')) document.getElementById('histTotalAmount').innerText = '₹0.00';
        return; 
    }
    
    let html=''; let count = 1; let totalAmt = 0;
    
    filtered.forEach(x => {
        let amt = parseFloat(x.amount) || 0;
        totalAmt += amt;
        
        html+=`<tr class="hover:bg-blue-50 transition-colors">
            <td class="p-4 text-center font-bold text-gray-400">${count++}</td>
            <td class="p-4 text-gray-600 font-semibold text-sm">${x.date}</td>
            <td class="p-4 text-center font-extrabold text-green-600 text-lg">${x.token||'-'}</td>
            <td class="p-4 font-bold text-gray-500 uppercase tracking-wider text-xs">UHID-${x.uhid||'-'}</td>
            <td class="p-4 font-bold text-blue-700 text-sm">${x.bill}</td>
            <td class="p-4 font-bold text-gray-800 text-base">${x.name}</td>
            <td class="p-4 font-extrabold text-green-700 text-lg">₹${x.amount}</td>
            <td class="p-4 text-center">
                <button onclick="editHistoryRecord('${x.bill}')" class="text-blue-600 font-bold hover:text-blue-800 mr-4 transition-colors">Edit</button>
                <button onclick="deleteHistoryRecord('${x.bill}')" class="text-red-500 font-bold hover:text-red-700 transition-colors">Delete</button>
            </td>
        </tr>`;
    });
    
    tb.innerHTML = html;
    
    if(document.getElementById('histShowCount')) document.getElementById('histShowCount').innerText = filtered.length;
    if(document.getElementById('histTotalAmount')) document.getElementById('histTotalAmount').innerText = '₹' + totalAmt.toFixed(2);
}

// ==========================================
// HISTORY LOGIC
// ==========================================
async function saveToHistory(token, bill, uhid, name, dateStr, totalStr) {
    let age = document.getElementById("age").value; let gender = document.getElementById("gender").value; let doctor = document.getElementById("doctor").value;
    let payload = { uhid, token, bill, date: dateStr, name, age, gender, doctor, amount: totalStr, services: billServices };
    await fetch('/api/history', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload) });
}

async function renderHistory() {
    let tb = document.getElementById('historyTableBody'); if(!tb) return;
    
    // Fetch Data
    let res = await fetch('/api/history'); 
    let history = await res.json();
    
    // Apply Date Filter if selected
    let filterDate = document.getElementById('historyDateFilter') ? document.getElementById('historyDateFilter').value : '';
    
    if (filterDate) {
        // Convert HTML date (YYYY-MM-DD) to our database format (DD/MM/YYYY)
        let parts = filterDate.split('-');
        let formattedFilterDate = `${parts[2]}/${parts[1]}/${parts[0]}`;
        
        history = history.filter(x => {
            if(!x.date) return false;
            // Extract just the "DD/MM/YYYY" part from "DD/MM/YYYY, hh:mm pm"
            let dbDate = x.date.split(',')[0].trim();
            return dbDate === formattedFilterDate;
        });
    }
    
    // If no records found after filtering
    if(!history.length) {
        tb.innerHTML = '<tr><td colspan="8" class="p-8 text-center text-gray-500 font-medium text-base">No history found for the selected criteria.</td></tr>';
        return; 
    }
    
    let html=''; 
    let count = 1; // Start serial number counter
    
    history.forEach(x => {
        html+=`<tr class="bg-white hover:bg-blue-50 transition-colors">
            <td class="p-4 border-r border-gray-100 text-center font-bold text-gray-400">${count++}</td>
            <td class="p-4 border-r border-gray-100 font-extrabold text-green-600">${x.token||'-'}</td>
            <td class="p-4 border-r border-gray-100 font-bold text-gray-500 uppercase text-xs tracking-wider">UHID-${x.uhid||'-'}</td>
            <td class="p-4 border-r border-gray-100 font-bold text-blue-700">${x.bill}</td>
            <td class="p-4 border-r border-gray-100 text-gray-600 font-medium">${x.date}</td>
            <td class="p-4 border-r border-gray-100 font-bold text-gray-800">${x.name}</td>
            <td class="p-4 border-r border-gray-100 font-extrabold text-green-700 text-base">₹${x.amount}</td>
            <td class="p-4 text-center whitespace-nowrap">
                <button onclick="editHistoryRecord('${x.bill}')" class="text-blue-600 font-bold hover:text-blue-800 mr-4 transition-colors">Edit</button>
                <button onclick="deleteHistoryRecord('${x.bill}')" class="text-red-500 font-bold hover:text-red-700 transition-colors">Delete</button>
            </td>
        </tr>`;
    });
    tb.innerHTML = html;
}

// Helper to clear the date filter
function clearHistoryFilter() {
    let dateInput = document.getElementById('historyDateFilter');
    if(dateInput) {
        dateInput.value = '';
        renderHistory();
    }
}

async function deleteHistoryRecord(billNo) {
    if(confirm(`Are you sure you want to delete Bill No: ${billNo}?`)) {
        await fetch('/api/history', { method: 'DELETE', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({bill: billNo}) });
        renderHistory(); updateTodayTokensList();
    }
}

async function editHistoryRecord(billNo) {
    let res = await fetch('/api/history'); let history = await res.json();
    let record = history.find(h => h.bill === billNo);
    if(record) {
        await navigate('reception_bill');
        setTimeout(() => {
            document.getElementById("uhid").value = record.uhid || ''; 
            document.getElementById("tokenNo").value = record.token || ''; 
            document.getElementById("billNo").value = record.bill || '';
            document.getElementById("name").value = record.name || ''; 
            document.getElementById("age").value = record.age || '';
            document.getElementById("gender").value = record.gender || ''; 
            document.getElementById("doctor").value = record.doctor || '';
            billServices = record.services || [];
            renderServices(); updatePreview();
        }, 150);
    }
}

async function renderHistory() {
    let tb = document.getElementById('historyTableBody'); if(!tb) return;
    let res = await fetch('/api/history'); let history = await res.json();
    if(!history.length) return tb.innerHTML = '<tr><td colspan="7" class="p-6 text-center text-gray-500">No history found.</td></tr>';
    
    let html=''; 
    history.forEach(x => {
        html+=`<tr class="border-b bg-white hover:bg-gray-50">
            <td class="p-3 border font-bold text-green-700">${x.token||'-'}</td>
            <td class="p-3 border font-bold text-gray-600">UHID-${x.uhid||'-'}</td>
            <td class="p-3 border text-blue-800">${x.bill}</td>
            <td class="p-3 border">${x.date}</td>
            <td class="p-3 border font-semibold">${x.name}</td>
            <td class="p-3 border font-bold text-green-700">₹${x.amount}</td>
            <td class="p-3 border text-center whitespace-nowrap">
                <button onclick="editHistoryRecord('${x.bill}')" class="text-blue-600 font-bold hover:text-blue-800 mr-3 transition-colors">Edit</button>
                <button onclick="deleteHistoryRecord('${x.bill}')" class="text-red-500 font-bold hover:text-red-700 transition-colors">Delete</button>
            </td>
        </tr>`;
    });
    tb.innerHTML = html;
}

async function deleteHistoryRecord(billNo) {
    if(confirm(`Are you sure you want to delete Bill No: ${billNo}?`)) {
        await fetch('/api/history', { method: 'DELETE', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({bill: billNo}) });
        renderHistory(); updateTodayTokensList();
    }
}

async function editHistoryRecord(billNo) {
    let res = await fetch('/api/history'); let history = await res.json();
    let record = history.find(h => h.bill === billNo);
    if(record) {
        await navigate('reception_bill');
        setTimeout(() => {
            document.getElementById("uhid").value = record.uhid || ''; 
            document.getElementById("tokenNo").value = record.token || ''; 
            document.getElementById("billNo").value = record.bill || '';
            document.getElementById("name").value = record.name || ''; 
            document.getElementById("age").value = record.age || '';
            document.getElementById("gender").value = record.gender || ''; 
            document.getElementById("doctor").value = record.doctor || '';
            billServices = record.services || [];
            renderServices(); updatePreview();
        }, 150);
    }
}

// ==========================================
// SETTINGS, BACKUP & MASTERS LOGIC
// ==========================================
function switchSettingsTab(tabId) {
    document.querySelectorAll('.settings-pane').forEach(el => { el.classList.remove('block'); el.classList.add('hidden'); });
    document.querySelectorAll('.settings-tab-btn').forEach(btn => { btn.classList.remove('text-blue-600', 'border-blue-600'); btn.classList.add('text-gray-500', 'border-transparent'); });
    document.getElementById(tabId).classList.remove('hidden'); document.getElementById(tabId).classList.add('block');
    let activeBtn = document.getElementById('btn-' + tabId);
    if(tabId === 'tab-backup') activeBtn.classList.add('text-red-600', 'border-red-600');
    else activeBtn.classList.add('text-blue-600', 'border-blue-600');
    activeBtn.classList.remove('text-gray-500', 'border-transparent');
}

async function loadSettingsToUI(type) {
    const s = { 
        n: await apiGet('hospitalName')||'ARYAVART HOSPITAL', a1: await apiGet('address1')||'N.H-58 Near Toll Plaza', 
        a2: await apiGet('address2')||'Meerut (U.P.)', p: await apiGet('phone')||'PH : +91-7055218361', 
        l: await apiGet('logoImg'), sig: await apiGet('signImg') 
    };
    let pre = type === 'rx' ? 'Rx' : '';
    if(document.getElementById(`pHospitalName${pre}`)) {
        document.getElementById(`pHospitalName${pre}`).innerText = s.n; document.getElementById(`pAddress1${pre}`).innerText = s.a1; document.getElementById(`pAddress2${pre}`).innerText = s.a2; document.getElementById(`pPhone${pre}`).innerText = s.p;
        if(s.l) { document.getElementById(`pLogo${pre}`).src = s.l; document.getElementById(`pLogo${pre}`).style.display='block'; document.getElementById(`pAutoLogo${pre}`).style.display='none'; }
        else { document.getElementById(`pAutoLogo${pre}`).innerText = s.n.substring(0,2).toUpperCase(); document.getElementById(`pAutoLogo${pre}`).style.display='flex'; document.getElementById(`pLogo${pre}`).style.display='none'; }
        if(s.sig) { document.getElementById(`pSignature${pre}`).src = s.sig; document.getElementById(`pSignature${pre}`).style.display='block'; }
    }
}

async function populateSettingsForm() {
    if(!document.getElementById('setHospitalName')) return;
    document.getElementById('setHospitalName').value = await apiGet('hospitalName')||'ARYAVART HOSPITAL';
    document.getElementById('setAddress1').value = await apiGet('address1')||'N.H-58 Near Toll Plaza';
    document.getElementById('setAddress2').value = await apiGet('address2')||'Meerut (U.P.)';
    document.getElementById('setPhone').value = await apiGet('phone')||'PH : +91-7055218361';
}

function fileToBase64(file) { return new Promise((r, j) => { const reader = new FileReader(); reader.readAsDataURL(file); reader.onload=()=>r(reader.result); reader.onerror=e=>j(e); }); }

async function saveSettings() {
    let keys = ['hospitalName','address1','address2','phone'];
    for(let k of keys) await apiSet(k, document.getElementById('set'+k.charAt(0).toUpperCase()+k.slice(1)).value);
    const lf = document.getElementById('setLogoFile').files[0]; if(lf) await apiSet('logoImg', await fileToBase64(lf));
    const sf = document.getElementById('setSignatureFile').files[0]; if(sf) await apiSet('signImg', await fileToBase64(sf));
    document.getElementById('saveMessage').classList.remove('hidden'); setTimeout(() => document.getElementById('saveMessage').classList.add('hidden'), 3000);
}
async function clearSettings() { 
    if(confirm("Clear settings?")) { 
        let keys = ['hospitalName','address1','address2','phone','logoImg','signImg'];
        for(let k of keys) await apiSet(k, null); populateSettingsForm(); 
    } 
}

function downloadBackup() { window.location.href = '/api/backup'; }
async function uploadRestore() {
    const fileInput = document.getElementById('restoreFile');
    if (!fileInput.files.length) return alert("Please select a .db backup file first.");
    if(confirm("WARNING: Restoring will overwrite all current data. Continue?")) {
        const formData = new FormData(); formData.append('file', fileInput.files[0]);
        let res = await fetch('/api/restore', { method: 'POST', body: formData });
        let data = await res.json();
        if(data.status === 'success') { alert("Database restored successfully! The application will now reload."); window.location.reload(); } 
        else { alert("Restore failed: " + data.message); }
    }
}

function renderMasters() {
    let dh=''; masterDoctors.forEach((d,i)=>dh+=`<tr class="border-b border-gray-100 hover:bg-gray-50 table w-full table-fixed"><td class="p-4 w-5/12 font-semibold text-gray-800">${d.name}</td><td class="p-4 w-5/12 text-gray-600">${d.dept}</td><td class="p-4 w-2/12 text-center whitespace-nowrap"><button onclick="editMasterDoctor(${i})" class="text-blue-600 hover:text-blue-800 mr-4 font-bold transition-colors">Edit</button><button onclick="removeMasterDoctor(${i})" class="text-red-500 hover:text-red-700 font-bold transition-colors">Delete</button></td></tr>`);
    if(document.getElementById("masterDocsTableBody")) document.getElementById("masterDocsTableBody").innerHTML = dh;
    let sh=''; masterServices.forEach((s,i)=>sh+=`<tr class="border-b border-gray-100 hover:bg-gray-50 table w-full table-fixed"><td class="p-4 w-7/12 font-semibold text-gray-800">${s.name}</td><td class="p-4 w-3/12 font-bold text-green-700">₹${s.rate}</td><td class="p-4 w-2/12 text-center whitespace-nowrap"><button onclick="editMasterService(${i})" class="text-blue-600 hover:text-blue-800 mr-4 font-bold transition-colors">Edit</button><button onclick="removeMasterService(${i})" class="text-red-500 hover:text-red-700 font-bold transition-colors">Delete</button></td></tr>`);
    if(document.getElementById("masterServsTableBody")) document.getElementById("masterServsTableBody").innerHTML = sh;
    let mh=''; masterMedicines.forEach((m,i)=>mh+=`<tr class="border-b border-gray-100 hover:bg-gray-50 table w-full table-fixed"><td class="p-4 w-10/12 font-semibold text-gray-800">${m.name}</td><td class="p-4 w-2/12 text-center whitespace-nowrap"><button onclick="editMasterMedicine(${i})" class="text-blue-600 hover:text-blue-800 mr-4 font-bold transition-colors">Edit</button><button onclick="removeMasterMedicine(${i})" class="text-red-500 hover:text-red-700 font-bold transition-colors">Delete</button></td></tr>`);
    if(document.getElementById("masterMedsTableBody")) document.getElementById("masterMedsTableBody").innerHTML = mh;
    let ih=''; masterInvestigations.forEach((inv,i)=>ih+=`<tr class="border-b border-gray-100 hover:bg-gray-50 table w-full table-fixed"><td class="p-4 w-10/12 font-semibold text-gray-800">${inv.name}</td><td class="p-4 w-2/12 text-center whitespace-nowrap"><button onclick="editMasterInvestigation(${i})" class="text-blue-600 hover:text-blue-800 mr-4 font-bold transition-colors">Edit</button><button onclick="removeMasterInvestigation(${i})" class="text-red-500 hover:text-red-700 font-bold transition-colors">Delete</button></td></tr>`);
    if(document.getElementById("masterInvsTableBody")) document.getElementById("masterInvsTableBody").innerHTML = ih;
    let ch=''; masterComplaints.forEach((c,i)=>ch+=`<tr class="border-b border-gray-100 hover:bg-gray-50 table w-full table-fixed"><td class="p-4 w-10/12 font-semibold text-gray-800">${c.name}</td><td class="p-4 w-2/12 text-center whitespace-nowrap"><button onclick="editMasterComplaint(${i})" class="text-blue-600 hover:text-blue-800 mr-4 font-bold transition-colors">Edit</button><button onclick="removeMasterComplaint(${i})" class="text-red-500 hover:text-red-700 font-bold transition-colors">Delete</button></td></tr>`);
    if(document.getElementById("masterCompsTableBody")) document.getElementById("masterCompsTableBody").innerHTML = ch;
    let diagh=''; masterDiagnoses.forEach((d,i)=>diagh+=`<tr class="border-b border-gray-100 hover:bg-gray-50 table w-full table-fixed"><td class="p-4 w-10/12 font-semibold text-gray-800">${d.name}</td><td class="p-4 w-2/12 text-center whitespace-nowrap"><button onclick="editMasterDiagnosis(${i})" class="text-blue-600 hover:text-blue-800 mr-4 font-bold transition-colors">Edit</button><button onclick="removeMasterDiagnosis(${i})" class="text-red-500 hover:text-red-700 font-bold transition-colors">Delete</button></td></tr>`);
    if(document.getElementById("masterDiagsTableBody")) document.getElementById("masterDiagsTableBody").innerHTML = diagh;
}

function addMasterDoctor() { let n=document.getElementById("newDocName").value; let d=document.getElementById("newDocDept").value; if(!n) return; if(currentEditDocIndex>-1) { masterDoctors[currentEditDocIndex]={name:n,dept:d}; currentEditDocIndex=-1; document.getElementById("btnSaveDoc").innerText="Add"; document.getElementById("btnSaveDoc").classList.replace('bg-blue-600','bg-indigo-600'); } else masterDoctors.push({name:n,dept:d}); document.getElementById("newDocName").value=''; document.getElementById("newDocDept").value=''; saveMasters(); }
function removeMasterDoctor(i) { if(confirm("Remove?")){ masterDoctors.splice(i,1); saveMasters(); } }
function editMasterDoctor(i) { document.getElementById("newDocName").value=masterDoctors[i].name; document.getElementById("newDocDept").value=masterDoctors[i].dept||''; currentEditDocIndex=i; document.getElementById("btnSaveDoc").innerText="Update"; document.getElementById("btnSaveDoc").classList.replace('bg-indigo-600','bg-blue-600'); }

function addMasterService() { let n=document.getElementById("newServName").value; let r=parseFloat(document.getElementById("newServRate").value)||0; if(!n) return; if(currentEditServIndex>-1) { masterServices[currentEditServIndex]={name:n,rate:r}; currentEditServIndex=-1; document.getElementById("btnSaveServ").innerText="Add"; document.getElementById("btnSaveServ").classList.replace('bg-blue-600','bg-green-600'); } else masterServices.push({name:n,rate:r}); document.getElementById("newServName").value=''; document.getElementById("newServRate").value=''; saveMasters(); }
function removeMasterService(i) { if(confirm("Remove?")){ masterServices.splice(i,1); saveMasters(); } }
function editMasterService(i) { document.getElementById("newServName").value=masterServices[i].name; document.getElementById("newServRate").value=masterServices[i].rate; currentEditServIndex=i; document.getElementById("btnSaveServ").innerText="Update"; document.getElementById("btnSaveServ").classList.replace('bg-green-600','bg-blue-600'); }

function addMasterMedicine() { let n=document.getElementById("newMedName").value; if(!n) return; if(currentEditMedIndex>-1) { masterMedicines[currentEditMedIndex]={name:n}; currentEditMedIndex=-1; document.getElementById("btnSaveMed").innerText="Add"; document.getElementById("btnSaveMed").classList.replace('bg-blue-600','bg-green-600'); } else masterMedicines.push({name:n}); document.getElementById("newMedName").value=''; saveMasters(); }
function removeMasterMedicine(i) { if(confirm("Remove?")){ masterMedicines.splice(i,1); saveMasters(); } }
function editMasterMedicine(i) { document.getElementById("newMedName").value=masterMedicines[i].name; currentEditMedIndex=i; document.getElementById("btnSaveMed").innerText="Update"; document.getElementById("btnSaveMed").classList.replace('bg-green-600','bg-blue-600'); }

function addMasterInvestigation() { let n=document.getElementById("newInvName").value; if(!n) return; if(currentEditInvIndex>-1) { masterInvestigations[currentEditInvIndex]={name:n}; currentEditInvIndex=-1; document.getElementById("btnSaveInv").innerText="Add"; document.getElementById("btnSaveInv").classList.replace('bg-blue-600','bg-yellow-600'); } else masterInvestigations.push({name:n}); document.getElementById("newInvName").value=''; saveMasters(); }
function removeMasterInvestigation(i) { if(confirm("Remove?")){ masterInvestigations.splice(i,1); saveMasters(); } }
function editMasterInvestigation(i) { document.getElementById("newInvName").value=masterInvestigations[i].name; currentEditInvIndex=i; document.getElementById("btnSaveInv").innerText="Update"; document.getElementById("btnSaveInv").classList.replace('bg-yellow-600','bg-blue-600'); }

function addMasterComplaint() { let n=document.getElementById("newCompName").value; if(!n) return; if(currentEditCompIndex>-1) { masterComplaints[currentEditCompIndex]={name:n}; currentEditCompIndex=-1; document.getElementById("btnSaveComp").innerText="Add"; document.getElementById("btnSaveComp").classList.replace('bg-blue-600','bg-orange-600'); } else masterComplaints.push({name:n}); document.getElementById("newCompName").value=''; saveMasters(); }
function removeMasterComplaint(i) { if(confirm("Remove?")){ masterComplaints.splice(i,1); saveMasters(); } }
function editMasterComplaint(i) { document.getElementById("newCompName").value=masterComplaints[i].name; currentEditCompIndex=i; document.getElementById("btnSaveComp").innerText="Update"; document.getElementById("btnSaveComp").classList.replace('bg-orange-600','bg-blue-600'); }

function addMasterDiagnosis() { let n=document.getElementById("newDiagName").value; if(!n) return; if(currentEditDiagIndex>-1) { masterDiagnoses[currentEditDiagIndex]={name:n}; currentEditDiagIndex=-1; document.getElementById("btnSaveDiag").innerText="Add"; document.getElementById("btnSaveDiag").classList.replace('bg-blue-600','bg-purple-600'); } else masterDiagnoses.push({name:n}); document.getElementById("newDiagName").value=''; saveMasters(); }
function removeMasterDiagnosis(i) { if(confirm("Remove?")){ masterDiagnoses.splice(i,1); saveMasters(); } }
function editMasterDiagnosis(i) { document.getElementById("newDiagName").value=masterDiagnoses[i].name; currentEditDiagIndex=i; document.getElementById("btnSaveDiag").innerText="Update"; document.getElementById("btnSaveDiag").classList.replace('bg-purple-600','bg-blue-600'); }