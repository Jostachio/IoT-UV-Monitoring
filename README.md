## Struktur Proyek (Lengkap)
```text
uv-monitoring-iot/
├── config/
│   └── contractInfo.json      # Auto-generated saat deploy (alamat kontrak, ABI path, RPC)
├── contracts/
│   └── UVHashRegistry.sol     # Smart contract penyimpanan hash SHA-256
├── data/
│   └── readings.json          # Log metadata lokal (di-ignore Git, untuk verifikasi hash)
├── public/
│   ├── app.js                 # Polling API, Chart.js, filter device, copy hash
│   ├── index.html             # Halaman utama dashboard
│   └── styles.css             # Styling dashboard & badge status/kategori UV
├── scripts/
│   ├── deploy.js              # Deploy kontrak ke Hardhat lokal & update contractInfo.json
│   └── testStore.js           # Uji storeData, getCount, dan getRecord
├── src/
│   ├── contractClient.js      # Helper koneksi ethers v5 ke UVHashRegistry
│   └── utils.js               # Kategori UV, alert, hashing SHA-256, helper readings.json
├── tools/
│   ├── checkCode.js           # Cek keberadaan bytecode kontrak
│   ├── printStoreSig.js       # Cek signature fungsi storeData
│   └── verifyCountAndLast.js  # Cek chainId, block, getCount, dan record terakhir
├── hardhat.config.js
├── package.json
├── processor.js               # Consumer MQTT, SHA-256 hashing & auto storeData on-chain
├── sensor.js                  # Simulator 3 device UV & lux (round-robin tiap 5 detik)
├── server.js                  # Express web dashboard & API verifikasi hash
└── subscriber.js              # Verifikasi pesan MQTT masuk
```

### 5. Jalankan Sistem Lengkap + Web Dashboard (PPT 23–24)
Buka **5 terminal terpisah** di root folder:
```cmd
# Terminal 1 — Hardhat Local Node
npx hardhat node

# Terminal 2 — Deploy Kontrak (reset data/readings.json bila node baru dinyalakan ulang)
npm run reset:data
npx hardhat run scripts/deploy.js --network localhost

# Terminal 3 — Backend Processor (Hash + On-Chain)
node processor.js

# Terminal 4 — Sensor Simulator (3 device round-robin)
node sensor.js

# Terminal 5 — Express Dashboard
npm start
```
Lalu buka `http://localhost:3000` di browser.

### Uji Tamper Detection
1. Tunggu beberapa baris tampil hijau dengan status `VERIFIED`.
2. Buka `data/readings.json`, ubah salah satu nilai `uvIndex` atau `lux`, lalu simpan.
3. Dalam ±3 detik, dashboard menghitung ulang hash SHA-256 dan menandai baris tersebut merah `TAMPERED`.