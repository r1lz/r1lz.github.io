// =============================================
// BLOG METADATA (loaded on index + blog-post pages)
// =============================================

const BLOG_POSTS = [
    { id:1, pin:3, cat:'pentest', title:'WP2Shell (Weekend to Shell Edition)', excerpt:'Gimana ceritanya sebuah celah "route-confusion" sepele yang di-chain bareng SQL injection bisa berujung jadi Pre-Auth RCE di WordPress? Ini dia bedah tuntasnya.', date:'23 Jul 2026', read:'12 min' },
    { id:2, cat:'pentest', title:'IDOR: Ganti Satu Angka, Akses Data Orang Lain', excerpt:'Kerentanan logika paling favorit karena scanner sering kali buta terhadapnya. Ini analisis bagaimana IDOR terjadi di level database dan cara mencarinya secara manual.', date:'5 Agu 2026', read:'6 min' },
    { id:3, cat:'pentest', title:'XSS Lebih dari Sekadar Alert Box: Dari Popup ke Session Hijacking', excerpt:'Banyak yang meremehkan XSS karena hanya menghasilkan popup alert(1). Mari kita bongkar bagaimana XSS dieksploitasi untuk membajak sesi user dan cara membentenginya.', date:'28 Jul 2026', read:'7 min' },
    { id:4, pin:1, cat:'pentest', title:'DotNetNuke: XSS to RCE (CVE-2026-40321)', excerpt:'Pernah ngerasa dapet 0-day tapi ternyata versi lama, terus update versi baru dan akhirnya nemu beneran 0-day? Ini perjalanan seru XSS to RCE di DotNetNuke.', date:'22 Apr 2026', read:'10 min' },
    { id:5, pin:2, cat:'web', title:'OpenClaw untuk normies', excerpt:'Jika mengikuti perkembangan terkait AI, pasti nama OpenClaw sudah tidak asing lagi. Pertanyaannya, apakah hype-nya sebanding dengan apa yang ditawarkan?', date:'14 Mar 2026', read:'10 min' }
];

const catMap = { pentest:'bcat-pentest', web:'bcat-web', ctf:'bcat-ctf' };
const catLabel = { pentest:'Pentest', web:'Web Dev', ctf:'CTF' };
