/*
 * Pengaturan bersama layar pembuka beranda (components/landing/hero-intro.tsx). Sengaja di modul biasa, bukan di
 * berkas "use client", supaya bisa dipakai komponen server (hero.tsx, app/layout.tsx) sebagai nilai sungguhan.
 */

/** Saat tirai pembuka mulai terangkat (ms sejak halaman tampil). Semua jeda hero lain dihitung dari sini. */
export const INTRO_CURTAIN = 2500;
/** Kunci sessionStorage penanda pembuka sudah ditonton di sesi peramban ini. */
export const INTRO_SEEN_KEY = "sandira:intro";
/** Atribut <html> yang membuat beranda melewati layar putih (lihat globals.css). */
export const INTRO_SEEN_ATTR = "data-intro-seen";
