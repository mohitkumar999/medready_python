from flask import Flask, send_from_directory, jsonify, request, send_file
import sqlite3
import os
import json

# Define Paths
BASE_DIR = os.path.abspath(os.path.dirname(__file__))
FRONTEND_DIR = os.path.join(BASE_DIR, '..', 'frontend')
DB_PATH = os.path.join(BASE_DIR, 'database.db')

app = Flask(__name__, static_folder=FRONTEND_DIR)

# --- DATABASE SETUP ---
def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # 1. Billing History Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            token TEXT, bill TEXT, date TEXT, 
            name TEXT, age TEXT, gender TEXT, 
            doctor TEXT, amount TEXT
        )
    ''')
    try: cursor.execute("ALTER TABLE history ADD COLUMN services TEXT")
    except sqlite3.OperationalError: pass 
    try: cursor.execute("ALTER TABLE history ADD COLUMN uhid TEXT")
    except sqlite3.OperationalError: pass 
        
    # 2. App Settings & Masters Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS app_data (
            key TEXT PRIMARY KEY,
            value TEXT
        )
    ''')

    # 3. NEW: Doctor Prescriptions Table (For EMR)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS prescriptions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            token TEXT, uhid TEXT, date TEXT, patient_name TEXT,
            doctor TEXT, vitals TEXT, complaint TEXT, diagnosis TEXT,
            medicines TEXT, investigations TEXT
        )
    ''')
    
    conn.commit()
    conn.close()
    print("Database initialized successfully.")

# --- ROUTING (SERVING HTML) ---
@app.route('/')
def serve_index():
    return send_from_directory(FRONTEND_DIR, 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory(FRONTEND_DIR, path)

# --- API ENDPOINTS ---
@app.route('/api/data/<key>', methods=['GET', 'POST'])
def handle_data(key):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    if request.method == 'POST':
        value = request.json.get('value')
        c.execute("REPLACE INTO app_data (key, value) VALUES (?, ?)", (key, json.dumps(value)))
        conn.commit()
        conn.close()
        return jsonify({"status": "success"})
    else:
        c.execute("SELECT value FROM app_data WHERE key=?", (key,))
        row = c.fetchone()
        conn.close()
        if row: return jsonify({"value": json.loads(row[0])})
        return jsonify({"value": None})

@app.route('/api/history', methods=['GET', 'POST', 'DELETE'])
def handle_history():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    if request.method == 'POST':
        data = request.json
        c.execute("SELECT id FROM history WHERE bill=?", (data.get('bill'),))
        if c.fetchone():
            c.execute("""UPDATE history SET uhid=?, token=?, date=?, name=?, age=?, gender=?, doctor=?, amount=?, services=? WHERE bill=?""", 
                      (data.get('uhid'), data.get('token'), data.get('date'), data.get('name'), data.get('age'), data.get('gender'), data.get('doctor'), data.get('amount'), json.dumps(data.get('services', [])), data.get('bill')))
        else:
            c.execute("""INSERT INTO history (uhid, token, bill, date, name, age, gender, doctor, amount, services) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                      (data.get('uhid'), data.get('token'), data.get('bill'), data.get('date'), data.get('name'), data.get('age'), data.get('gender'), data.get('doctor'), data.get('amount'), json.dumps(data.get('services', []))))
        conn.commit()
        conn.close()
        return jsonify({"status": "success"})
    elif request.method == 'DELETE':
        data = request.get_json(silent=True)
        if data and 'bill' in data: c.execute("DELETE FROM history WHERE bill=?", (data['bill'],))
        conn.commit()
        conn.close()
        return jsonify({"status": "success"})
    else:
        c.execute("SELECT uhid, token, bill, date, name, age, gender, doctor, amount, services FROM history ORDER BY id DESC")
        rows = c.fetchall()
        conn.close()
        history = []
        for r in rows:
            srv = []
            if len(r) > 9 and r[9]:
                try: srv = json.loads(r[9])
                except: pass
            history.append({"uhid": r[0], "token": r[1], "bill": r[2], "date": r[3], "name": r[4], "age": r[5], "gender": r[6], "doctor": r[7], "amount": r[8], "services": srv})
        return jsonify(history)

# NEW: API for EMR & Prescriptions
@app.route('/api/prescriptions', methods=['GET', 'POST'])
def handle_prescriptions():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    if request.method == 'POST':
        data = request.json
        c.execute("""INSERT INTO prescriptions (token, uhid, date, patient_name, doctor, vitals, complaint, diagnosis, medicines, investigations) 
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                  (data.get('token'), data.get('uhid'), data.get('date'), data.get('patient_name'), data.get('doctor'), 
                   json.dumps(data.get('vitals', {})), data.get('complaint'), data.get('diagnosis'), 
                   json.dumps(data.get('medicines', [])), json.dumps(data.get('investigations', []))))
        conn.commit()
        conn.close()
        return jsonify({"status": "success"})
    else:
        c.execute("SELECT uhid, date, patient_name, doctor, vitals, complaint, diagnosis, medicines, investigations FROM prescriptions ORDER BY id DESC")
        rows = c.fetchall()
        conn.close()
        rx_list = []
        for r in rows:
            rx_list.append({
                "uhid": r[0], "date": r[1], "patient_name": r[2], "doctor": r[3],
                "vitals": json.loads(r[4]) if r[4] else {}, "complaint": r[5], "diagnosis": r[6],
                "medicines": json.loads(r[7]) if r[7] else [], "investigations": json.loads(r[8]) if r[8] else []
            })
        return jsonify(rx_list)

@app.route('/api/backup', methods=['GET'])
def backup_db(): return send_file(DB_PATH, as_attachment=True, download_name="aryavart_backup.db")
@app.route('/api/restore', methods=['POST'])
def restore_db():
    file = request.files.get('file')
    if file and file.filename.endswith('.db'): file.save(DB_PATH); return jsonify({"status": "success"})
    return jsonify({"status": "error", "message": "Invalid file format."}), 400

if __name__ == '__main__':
    init_db()
    print("==================================================")
    print("MedReady Clinic Server is RUNNING.")
    print("Access on Reception PC: http://localhost:5000")
    print("==================================================")
    app.run(host='0.0.0.0', port=5000, debug=True)