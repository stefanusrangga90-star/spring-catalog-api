# Tugas Praktik Lab Week 12: Login dan Proteksi API dengan JWT

## Question 1: Mengapa endpoint `GET /api/products` harus mengembalikan status `401 Unauthorized` ketika diakses tanpa token JWT, dan apa perbedaan antara `401 Unauthorized` dengan `403 Forbidden`?

Endpoint `GET /api/products` dilindungi agar hanya pengguna yang sudah terautentikasi yang dapat mengakses atau memanipulasi data katalog produk. Ketika request dikirim tanpa header `Authorization: Bearer <token>` atau menggunakan token yang tidak valid/kedaluwarsa, server mengembalikan `401 Unauthorized`.

- **`401 Unauthorized` (Unauthenticated):** Klien belum terautentikasi atau kredensial/token JWT tidak disertakan, tidak valid, atau sudah kedaluwarsa. Klien perlu melakukan login terlebih dahulu untuk mendapatkan token yang sah.
- **`403 Forbidden` (Unauthorized/Access Denied):** Klien sudah berhasil terautentikasi (identitasnya dikenali oleh server), tetapi tidak memiliki hak akses (*role* atau *permission*) yang cukup untuk mengakses resource tersebut.

---

## Question 2: Jelaskan struktur dari JSON Web Token (JWT) yang dihasilkan saat login berhasil (`POST /api/auth/login`) dan fungsi masing-masing bagiannya!

JWT terdiri dari tiga bagian yang dipisahkan oleh tanda titik (`.`): `Header.Payload.Signature` (contoh: `eyJhbGci... . eyJzdWIi... . UxGc912r...`).

1. **Header:** Berisi metadata mengenai jenis token (`"typ": "JWT"`) dan algoritma kriptografi yang digunakan untuk menandatangani token, seperti HMAC SHA-256 (`"alg": "HS256"`), yang di-encode dalam format Base64Url.
2. **Payload:** Berisi *claims* atau data informasi pengguna, seperti `sub` (subject/username, misalnya `"admin"`), `iat` (*issued at* / waktu token dibuat), dan `exp` (*expiration* / waktu kedaluwarsa token), yang juga di-encode dalam format Base64Url.
3. **Signature:** Dihasilkan dari gabungan Header dan Payload yang telah di-encode, lalu di-hash menggunakan algoritma pada Header beserta `JWT_SECRET` rahasia di sisi server. Signature berfungsi memverifikasi keaslian token dan memastikan isi token tidak diubah (*tampered*) oleh pihak luar.

---

## Question 3: Mengapa pendekatan autentikasi menggunakan JWT bersifat *stateless*, dan apa keuntungannya dibandingkan *session-based authentication* tradisional?

JWT bersifat *stateless* karena server tidak perlu menyimpan data sesi pengguna di memori server atau database (`SessionCreationPolicy.STATELESS`). Seluruh informasi identitas pengguna dan masa berlaku sesi sudah tertanam di dalam token JWT itu sendiri yang disimpan di sisi klien (`localStorage`), dan server cukup memverifikasi tanda tangan (*signature*) token pada setiap request.

**Keuntungannya:**
- **Skalabilitas Tinggi (*Horizontal Scaling*):** Request dapat ditangani oleh server mana pun di balik *load balancer* tanpa perlu sinkronisasi *session store* antar-server.
- **Efisiensi Memori Server:** Server tidak terbebani penyimpanan jutaan sesi aktif pengguna.
- **Mudah Digunakan Lintas Platform:** Sangat cocok untuk arsitektur terpisah antara backend REST API dan berbagai klien (Web SPA, aplikasi mobile Android/iOS).

---

## Question 4: Mengapa `JWT_SECRET` tidak boleh ditulis langsung (*hardcoded*) di dalam kode sumber atau `application.properties` yang di-push ke GitHub?

Menyimpan `JWT_SECRET` secara *hardcoded* di dalam repositori kode sumber (terutama repositori publik) membuat kunci rahasia tersebut dapat dibaca oleh siapa saja. Jika pihak tidak berwenang mengetahui `JWT_SECRET`, mereka dapat membuat dan menandatangani token JWT palsu dengan identitas `admin` yang akan dianggap sah oleh server. Oleh karena itu, `JWT_SECRET` wajib disimpan menggunakan *environment variable* (`$env:JWT_SECRET`) agar terpisah dari kode program.

---

## Question 5: Bagaimana alur kerja pengiriman dan validasi JWT antara frontend (`login.js` & `app.js`) dan backend (`JwtAuthenticationFilter.java`) pada aplikasi katalog ini?

1. **Proses Login (`login.js` $\rightarrow$ `AuthController`):** Pengguna memasukkan username (`admin`) dan password (`password123`) pada `login.html`. `login.js` mengirim `POST /api/auth/login` berisi kredensial JSON. Jika cocok, backend membuat token JWT menggunakan `JwtUtils` dan mengembalikannya dalam respons JSON.
2. **Penyimpanan Token (`login.js`):** Frontend menyimpan token tersebut ke dalam browser menggunakan `localStorage.setItem('jwtToken', auth.token)` lalu mengarahkan halaman ke `index.html`.
3. **Pengiriman Request Terproteksi (`app.js`):** Saat memuat atau mengubah produk di `index.html`, `app.js` mengambil token dari `localStorage` dan menyisipkannya ke dalam HTTP Header setiap request `fetch`: `Authorization: Bearer <token>`.
4. **Validasi di Backend (`JwtAuthenticationFilter.java`):** Sebelum request mencapai `ProductController`, filter mencegat request, mengekstrak token setelah awalan `"Bearer "`, memvalidasi signature dan masa berlakunya melalui `jwtUtils.isTokenValid(token)`, lalu menyetel objek autentikasi ke `SecurityContextHolder` sehingga request diizinkan masuk. Jika token tidak ada atau tidak valid, backend mengembalikan `401 Unauthorized` dan frontend otomatis mengarahkan pengguna kembali ke `login.html`.