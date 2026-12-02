<script setup>
import { BRAND } from "../brand";
import LegalLayout from "./LegalLayout.vue";
</script>

<template>
  <LegalLayout title="Kebijakan Privasi">
    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">1. Pendahuluan</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>
          Kebijakan Privasi ini menjelaskan bagaimana {{ BRAND.parent }} ("kami", "Perusahaan"),
          sebagai penyelenggara layanan internet {{ BRAND.name }}, mengumpulkan, menggunakan,
          menyimpan, dan melindungi data pribadi Anda saat Anda berlangganan dan menggunakan
          layanan kami, baik melalui situs web, dashboard pelanggan, maupun komunikasi lainnya.
        </p>
        <p>
          Dengan mendaftar dan/atau menggunakan layanan kami, Anda dianggap telah membaca,
          memahami, dan menyetujui ketentuan dalam Kebijakan Privasi ini. Jika Anda tidak
          setuju, mohon untuk tidak menggunakan layanan kami.
        </p>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">2. Data yang Kami Kumpulkan</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>Kami mengumpulkan data pribadi yang Anda berikan saat pendaftaran dan penggunaan layanan, meliputi:</p>
        <ul class="list-disc pl-5 space-y-1.5">
          <li><span class="font-semibold text-navy">Data identitas</span> — nama lengkap, alamat email, nomor WhatsApp, dan alamat domisili pemasangan.</li>
          <li><span class="font-semibold text-navy">Data akun layanan</span> — username dan password akun internet (PPPoE/Hotspot/Static), serta kode pelanggan.</li>
          <li><span class="font-semibold text-navy">Data teknis jaringan</span> — alamat IP, alamat MAC perangkat, riwayat sesi koneksi, pemakaian bandwidth, dan status perangkat (ONU/ONT, ODP, dan perangkat pendukung lain).</li>
          <li><span class="font-semibold text-navy">Data pembayaran</span> — riwayat tagihan dan transaksi, nomor rekening bank, serta data transaksi melalui penyedia layanan pembayaran (payment gateway).</li>
          <li><span class="font-semibold text-navy">Data form cek coverage</span> — lokasi/koordinat yang Anda masukkan saat menggunakan fitur pengecekan area layanan.</li>
        </ul>
        <p>
          Kami hanya mengumpulkan data yang diperlukan untuk penyediaan, penagihan,
          dan dukungan layanan. Kami tidak meminta data pribadi sensitif (seperti
          dokumen identitas resmi) kecuali diwajibkan oleh ketentuan peraturan
          perundang-undangan yang berlaku.
        </p>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">3. Tujuan Pengumpulan Data</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>Data pribadi Anda digunakan untuk keperluan berikut:</p>
        <ul class="list-disc pl-5 space-y-1.5">
          <li>Proses pendaftaran, aktivasi, dan penyediaan layanan internet.</li>
          <li>Penagihan, pemrosesan pembayaran, dan penerbitan bukti transaksi.</li>
          <li>Dukungan teknis, penanganan gangguan, dan komunikasi terkait layanan.</li>
          <li>Pengiriman notifikasi tagihan, pembayaran, dan informasi layanan melalui email atau WhatsApp.</li>
          <li>Keamanan jaringan, pencegahan penyalahgunaan layanan, dan pemantauan kualitas jaringan.</li>
          <li>Peningkatan kualitas layanan dan pengembangan fitur baru.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">4. Penyimpanan dan Keamanan Data</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>
          Data pribadi Anda disimpan dalam basis data kami dan hanya diakses oleh
          personel yang berwenang sesuai tugasnya. Kami menerapkan langkah-langkah
          keamanan yang wajar, termasuk enkripsi data sensitif (seperti kredensial
          perangkat jaringan), kontrol akses berbasis peran, serta pemantauan akses
          terhadap sistem kami.
        </p>
        <p>
          Data disimpan selama diperlukan untuk penyediaan layanan dan pemenuhan
          kewajiban hukum. Data dapat dihapus atau dianonimkan setelah akun ditutup,
          kecuali kami diwajibkan menyimpannya berdasarkan peraturan perundang-undangan
          yang berlaku.
        </p>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">5. Pembagian Data dengan Pihak Ketiga</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>
          Kami tidak menjual atau menyewakan data pribadi Anda kepada pihak lain.
          Data dapat dibagikan hanya sejauh diperlukan untuk operasional layanan kepada:
        </p>
        <ul class="list-disc pl-5 space-y-1.5">
          <li><span class="font-semibold text-navy">Penyedia layanan pembayaran (payment gateway)</span> — untuk memproses transaksi pembayaran tagihan Anda.</li>
          <li><span class="font-semibold text-navy">Penyedia layanan notifikasi WhatsApp</span> — untuk mengirim notifikasi tagihan, pembayaran, dan informasi layanan.</li>
          <li><span class="font-semibold text-navy">Penyedia peta/coverage</span> — untuk menampilkan area layanan pada fitur pengecekan coverage.</li>
          <li><span class="font-semibold text-navy">Mitra/teknisi resmi</span> — sebatas data yang diperlukan untuk proses instalasi dan penanganan teknis di lokasi Anda.</li>
          <li><span class="font-semibold text-navy">Pihak berwenang</span> — sesuai ketentuan peraturan perundang-undangan yang berlaku.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">6. Cookie dan Penyimpanan Lokal</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>
          Situs dan dashboard kami menggunakan cookie serta penyimpanan lokal browser
          (localStorage/sessionStorage) semata-mata untuk mempertahankan sesi login,
          preferensi tampilan, dan fungsi dasar aplikasi. Kami tidak menggunakan cookie
          untuk iklan perilaku (behavioral advertising) dari pihak ketiga.
        </p>
        <p>
          Anda dapat mengatur browser untuk menolak cookie, namun sebagian fungsi
          dashboard mungkin tidak berjalan sebagaimana mestinya.
        </p>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">7. Hak Anda sebagai Pengguna</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>Anda berhak untuk:</p>
        <ul class="list-disc pl-5 space-y-1.5">
          <li>Mengetahui dan meminta salinan data pribadi yang kami simpan tentang Anda.</li>
          <li>Meminta koreksi data pribadi yang tidak akurat atau tidak lengkap.</li>
          <li>Meminta penghapusan data pribadi, dengan catatan data tertentu wajib kami simpan berdasarkan ketentuan hukum yang berlaku.</li>
          <li>Menolak pengiriman notifikasi promosi melalui email atau WhatsApp dengan menghubungi layanan pelanggan kami.</li>
        </ul>
        <p>
          Untuk mengajukan permohonan terkait data pribadi Anda, silakan hubungi kami
          melalui kanal resmi yang tercantum di bagian Kontak.
        </p>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">8. Perubahan Kebijakan Privasi</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>
          Kami dapat memperbarui Kebijakan Privasi ini sewaktu-waktu untuk
          menyesuaikan dengan perubahan layanan, teknologi, maupun peraturan
          perundang-undangan yang berlaku. Perubahan penting akan diumumkan
          melalui situs web dan/atau notifikasi ke akun Anda. Penggunaan layanan
          setelah perubahan berlaku merupakan bentuk persetujuan Anda terhadap
          versi kebijakan yang terbaru.
        </p>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">9. Kontak</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>
          Jika Anda memiliki pertanyaan, keluhan, atau permohonan terkait Kebijakan
          Privasi ini, silakan hubungi kami:
        </p>
        <ul class="list-disc pl-5 space-y-1.5">
          <li>WhatsApp: <a :href="BRAND.whatsapp" target="_blank" rel="noopener" class="text-accent font-semibold hover:underline">Layanan Pelanggan {{ BRAND.name }}</a></li>
          <li>Perusahaan: {{ BRAND.parent }}</li>
        </ul>
      </div>
    </section>
  </LegalLayout>
</template>
