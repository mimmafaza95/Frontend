<script setup>
import { BRAND } from "../brand";
import LegalLayout from "./LegalLayout.vue";
</script>

<template>
  <LegalLayout title="Syarat &amp; Ketentuan">
    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">1. Penerimaan Syarat dan Ketentuan</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>
          Syarat dan Ketentuan ini merupakan perjanjian yang mengikat antara Anda
          ("Pelanggan") dan {{ BRAND.parent }} ("kami", "Perusahaan") sebagai
          penyelenggara layanan internet {{ BRAND.name }}. Dengan mendaftar,
          berlangganan, dan/atau menggunakan layanan kami, Anda dianggap telah
          membaca, memahami, dan menyetujui seluruh ketentuan di bawah ini.
        </p>
        <p>
          Jika Anda tidak setuju dengan sebagian atau seluruh ketentuan ini,
          mohon untuk tidak menggunakan layanan kami.
        </p>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">2. Definisi</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <ul class="list-disc pl-5 space-y-1.5">
          <li><span class="font-semibold text-navy">Layanan</span> — jasa akses internet yang disediakan oleh kami beserta layanan pendukungnya (portal pelanggan, notifikasi, dan dukungan teknis).</li>
          <li><span class="font-semibold text-navy">Pelanggan</span> — perorangan atau badan usaha yang terdaftar dan berlangganan layanan kami.</li>
          <li><span class="font-semibold text-navy">Akun</span> — identitas berupa username dan/atau akses portal pelanggan yang digunakan untuk mengakses layanan.</li>
          <li><span class="font-semibold text-navy">Tagihan</span> — ketentuan biaya layanan yang harus dibayarkan Pelanggan sesuai siklus penagihan yang dipilih.</li>
          <li><span class="font-semibold text-navy">Isolir</span> — pembatasan akses sementara akibat keterlambatan pembayaran atau pelanggaran ketentuan layanan.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">3. Pendaftaran dan Akun</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <ul class="list-disc pl-5 space-y-1.5">
          <li>Pelanggan wajib memberikan data yang benar, lengkap, dan terkini saat mendaftar. Kami berhak menolak atau membatalkan pendaftaran yang data-diketahui tidak benar.</li>
          <li>Pelanggan bertanggung jawab penuh menjaga kerahasiaan username, password akun internet, dan akses portal pelanggan. Seluruh aktivitas yang terjadi melalui akun Pelanggan dianggap dilakukan oleh pemilik akun.</li>
          <li>Pelanggan wajib segera memberi tahu kami jika mengetahui adanya penyalahgunaan akun atau perangkat yang terhubung ke jaringan kami.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">4. Layanan Internet dan Ketersediaan</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <ul class="list-disc pl-5 space-y-1.5">
          <li>Kami berusaha menyediakan layanan dengan ketersediaan setinggi mungkin, namun tidak menjamin layanan bebas dari gangguan sepenuhnya (termasuk gangguan perangkat, cuaca, gangguan pihak ketiga, atau keadaan kahar/force majeure).</li>
          <li>Pemeliharaan jaringan terjadwal akan diumumkan sebelumnya melalui kanal resmi kami sejauh memungkinkan.</li>
          <li>Kecepatan yang dijanjikan pada paket merupakan kecepatan maksimum (best effort) dan dapat dipengaruhi oleh kondisi jaringan, jumlah pengguna, dan perangkat pelanggan.</li>
          <li>Kami dapat menerapkan kebijakan penggunaan wajar (fair use) untuk menjaga kualitas layanan bersama, antara lain batas pemakaian wajar pada paket tanpa kuota.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">5. Pembayaran dan Penagihan</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <ul class="list-disc pl-5 space-y-1.5">
          <li>Biaya layanan dibayarkan sesuai paket yang dipilih, siklus penagihan, dan tanggal jatuh tempo yang tercantum pada tagihan.</li>
          <li>Pembayaran dilakukan melalui kanal pembayaran resmi yang kami sediakan (termasuk payment gateway). Pembayaran di luar kanal resmi menjadi tanggung jawab Pelanggan.</li>
          <li>Keterlambatan pembayaran dapat dikenakan sanksi berupa denda (jika ada), penangguhan, dan/atau isolir akses hingga pembayaran lunas.</li>
          <li>Biaya layanan penanganan admin dan/atau biaya aktivasi dapat berlaku sesuai ketentuan yang diinformasikan saat pemasangan atau perubahan layanan.</li>
          <li>Setelah pembayaran lunas, aktivasi kembali layanan akan diproses secepatnya sesuai antrian teknis.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">6. Instalasi dan Perangkat</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <ul class="list-disc pl-5 space-y-1.5">
          <li>Pemasangan layanan dilakukan di lokasi yang terjangkau jaringan kami, dengan syarat teknis dan administratif yang berlaku.</li>
          <li>Biaya instalasi, perangkat (seperti ONU/ONT), dan material tambahan (kabel, konsektor, tiang, dst.) mengikuti kesepakatan saat pendaftaran.</li>
          <li>Kerusakan perangkat milik kami akibat kelalaian Pelanggan dapat dikenakan biaya perbaikan atau penggantian.</li>
          <li>Perpindahan titik pemasangan dalam satu lokasi dapat diproses dengan ketentuan teknis dan biaya yang berlaku.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">7. Kewajiban dan Larangan Penggunaan</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>Pelanggan dilarang:</p>
        <ul class="list-disc pl-5 space-y-1.5">
          <li>Menggunakan layanan untuk kegiatan melanggar hukum, termasuk namun tidak terbatas pada penyebaran konten ilegal, perjudian, penipuan, dan pelanggaran hak kekayaan intelektual.</li>
          <li>Menyewakan, menjual kembali (resale), atau membagikan akses internet kepada pihak lain tanpa izin tertulis dari kami.</li>
          <li>Melakukan aktivitas yang mengganggu keamanan atau stabilitas jaringan, termasuk peretasan, scanning, flood, dan penggunaan perangkat tidak sah.</li>
          <li>Memodifikasi konfigurasi perangkat jaringan milik kami tanpa izin.</li>
          <li>Menggunakan layanan untuk keperluan server berbeban tinggi tanpa kesepakatan khusus dengan kami.</li>
        </ul>
        <p>
          Pelanggaran terhadap ketentuan ini dapat berakibat penangguhan atau
          pengakhiran layanan tanpa pengembalian biaya yang telah dibayarkan.
        </p>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">8. Pembatasan Tanggung Jawab</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <ul class="list-disc pl-5 space-y-1.5">
          <li>Kami tidak bertanggung jawab atas kerugian tidak langsung yang timbul dari gangguan layanan, termasuk kehilangan data, kehilangan penghasilan, atau kerusakan perangkat Pelanggan (kecuali terbukti kelalaian kami).</li>
          <li>Kami tidak bertanggung jawab atas gangguan yang disebabkan oleh perangkat milik Pelanggan (router, WiFi, komputer), kesalahan konfigurasi pelanggan, atau perbuatan pihak ketiga.</li>
          <li>Kami tidak bertanggung jawab atas konten, layanan, atau kegiatan internet Pelanggan yang melanggar hukum maupun hak pihak lain.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">9. Pengakhiran Layanan</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <ul class="list-disc pl-5 space-y-1.5">
          <li>Pelanggan dapat mengajukan pengakhiran layanan (berhenti langganan) dengan menghubungi layanan pelanggan kami, dengan ketentuan pelunasan kewajiban biaya yang masih berjalan.</li>
          <li>Kami berhak mengakhiri atau menangguhkan layanan jika Pelanggan melanggar Syarat dan Ketentuan ini, tidak membayar tagihan dalam jangka waktu yang ditentukan, atau terbukti menggunakan layanan untuk kegiatan ilegal.</li>
          <li>Pengakhiran layanan tidak mengembalikan biaya yang telah dibayarkan untuk periode berjalan, kecuali diatur lain secara tertulis.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">10. Perubahan Syarat dan Ketentuan</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>
          Kami berhak mengubah Syarat dan Ketentuan ini sewaktu-waktu untuk
          menyesuaikan dengan perkembangan layanan, teknologi, maupun peraturan
          perundang-undangan yang berlaku. Perubahan akan diumumkan melalui situs
          web dan/atau notifikasi ke akun Pelanggan. Penggunaan layanan setelah
          perubahan berlaku merupakan bentuk persetujuan Pelanggan terhadap versi
          terbaru.
        </p>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">11. Hukum yang Berlaku dan Penyelesaian Sengketa</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>
          Syarat dan Ketentuan ini tunduk pada hukum Negara Republik Indonesia.
          Setiap perbedaan pendapat yang timbul akan diselesaikan secara musyawarah
          untuk mufakat terlebih dahulu melalui layanan pelanggan kami. Apabila
          tidak tercapai kesepakatan, para pihak sepakat menyelesaikannya melalui
          jalur hukum yang berlaku di wilayah yurisdiksi Indonesia.
        </p>
      </div>
    </section>

    <section>
      <h2 class="text-lg sm:text-xl font-bold text-navy">12. Kontak</h2>
      <div class="mt-3 space-y-3 text-sm sm:text-base text-gray-600 leading-relaxed">
        <p>
          Untuk pertanyaan lebih lanjut mengenai Syarat dan Ketentuan ini, silakan
          hubungi kami:
        </p>
        <ul class="list-disc pl-5 space-y-1.5">
          <li>WhatsApp: <a :href="BRAND.whatsapp" target="_blank" rel="noopener" class="text-accent font-semibold hover:underline">Layanan Pelanggan {{ BRAND.name }}</a></li>
          <li>Perusahaan: {{ BRAND.parent }}</li>
        </ul>
      </div>
    </section>
  </LegalLayout>
</template>
