import {
  Archive,
  ArrowRight,
  FileCheck2,
  History,
  KeyRound,
  LockKeyhole,
  LogIn,
  Rocket,
  ShieldCheck,
  UserRoundCog,
  UsersRound,
} from "lucide-react";
import { Foxy } from "@/components/brand/foxy";
import { Logo } from "@/components/brand/logo";
import { RoleTabs } from "@/components/landing/role-tabs";
import { ButtonLink } from "@/components/ui/button";

export function Roles() {
  return (
    <section id="peran" className="scroll-mt-24 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 max-w-2xl">
          <p className="font-display text-sm font-bold text-primary-600">Untuk siapa</p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">Satu aplikasi, lima peran</h2>
          <p className="mt-4 text-lg text-ink-soft">
            Setiap orang langsung melihat hal yang paling penting buat dirinya setelah masuk. Guru yang juga menjabat Waka
            Kurikulum cukup punya satu akun dan bisa berpindah tampilan.
          </p>
        </div>
        <RoleTabs />
      </div>
    </section>
  );
}

const STEPS = [
  {
    icon: UserRoundCog,
    tone: "bg-secondary-300 text-secondary-950",
    title: "Sekolah menyiapkan data",
    text: "Admin membuat akun, rombel, dan tahun ajaran. Kurikulum mengatur mapel, guru pengampu, dan jadwal.",
  },
  {
    icon: LogIn,
    tone: "bg-primary-500 text-white",
    title: "Masuk dengan akun sekolah",
    text: "Masuk dengan username dan password dari admin sekolah. Saat pertama masuk, kamu diminta membuat password baru.",
  },
  {
    icon: Rocket,
    tone: "bg-peach-300 text-tertiary-950",
    title: "Mulai belajar dan mengajar",
    text: "Guru mengunggah materi dan tugas, siswa mengerjakan, dan semua progres langsung terlihat di dashboard.",
  },
];

export function HowItWorks() {
  return (
    <section id="cara-kerja" className="scroll-mt-24 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-display text-sm font-bold text-primary-600">Cara mulai</p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">Tiga langkah, langsung jalan</h2>
        </div>
        <ol className="mt-12 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="relative rounded-3xl bg-white p-7 shadow-card">
              <span className="absolute top-6 right-7 font-display text-6xl font-extrabold text-canvas">{i + 1}</span>
              <span className={`grid size-12 place-items-center rounded-2xl ${step.tone}`}>
                <step.icon className="size-6" aria-hidden />
              </span>
              <h3 className="mt-6 font-display text-xl font-extrabold">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const SAFEGUARDS = [
  {
    icon: UsersRound,
    title: "Hak akses per peran",
    text: "Setiap peran hanya bisa membuka dan mengubah data yang jadi tanggung jawabnya. Pengecekan dilakukan di server, bukan sekadar menyembunyikan menu.",
  },
  {
    icon: ShieldCheck,
    title: "Data siswa terlindungi",
    text: "Siswa tidak bisa melihat nilai, tugas, atau dokumen siswa lain, baik lewat tampilan, alamat URL, maupun API.",
  },
  {
    icon: History,
    title: "Riwayat perubahan",
    text: "Perubahan data penting, termasuk nilai, tercatat di audit log: siapa yang mengubah, kapan, dan apa yang berubah.",
  },
  {
    icon: KeyRound,
    title: "Login yang aman",
    text: "Password disimpan dalam bentuk hash, login dibatasi saat terlalu banyak percobaan gagal, dan sesi lama berakhir saat password diganti.",
  },
  {
    icon: Archive,
    title: "Arsip per tahun ajaran",
    text: "Data setiap tahun ajaran dan semester disimpan terpisah, jadi tidak tercampur dengan data baru dan tetap bisa dibuka.",
  },
  {
    icon: FileCheck2,
    title: "Unggahan diperiksa",
    text: "Ukuran dan jenis file dibatasi sesuai pengaturan sekolah, dan file hanya bisa dibuka oleh pengguna yang berhak.",
  },
];

export function Security() {
  return (
    <section id="keamanan" className="scroll-mt-24 px-3 py-10 sm:px-6">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[40px] bg-ink px-6 py-16 text-white sm:px-12">
        <div className="relative grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <span className="grid size-14 place-items-center rounded-3xl bg-secondary-400 text-secondary-950">
              <LockKeyhole className="size-7" aria-hidden />
            </span>
            <h2 className="mt-6 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Aman untuk data sekolah</h2>
            <p className="mt-4 text-lg text-white/75">
              Data akademik itu sensitif. Vulpia dirancang supaya setiap orang hanya melihat apa yang memang boleh dilihatnya.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {SAFEGUARDS.map((item) => (
              <li key={item.title} className="rounded-3xl bg-white/[0.06] p-5 ring-1 ring-white/10">
                <item.icon className="size-6 text-secondary-300" aria-hidden />
                <h3 className="mt-3 font-display text-lg font-bold">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/70">{item.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: "Bagaimana cara mendapatkan akun?",
    a: "Akun dibuat oleh admin sekolah, jadi tidak ada pendaftaran sendiri. Username siswa biasanya NIS, sedangkan username guru dan staf ditentukan admin.",
  },
  {
    q: "Saya lupa password, harus bagaimana?",
    a: "Hubungi admin sekolah atau wali kelas. Admin bisa mereset password, lalu kamu akan diminta membuat password baru saat masuk berikutnya.",
  },
  {
    q: "Bisa dibuka lewat HP?",
    a: "Bisa. Tampilan Vulpia menyesuaikan layar laptop, tablet, dan HP, termasuk navigasi bawah yang mudah dijangkau jempol.",
  },
  {
    q: "Apakah siswa bisa melihat nilai siswa lain?",
    a: "Tidak. Siswa hanya bisa melihat nilai, tugas, dan keaktifannya sendiri. Guru hanya mengelola kelas yang diampunya.",
  },
  {
    q: "Guru saya juga Waka Kurikulum. Perlu dua akun?",
    a: "Tidak perlu. Satu akun bisa punya lebih dari satu peran, dan pengguna bisa berpindah tampilan tanpa keluar dari aplikasi.",
  },
  {
    q: "Data tahun ajaran lalu hilang tidak?",
    a: "Tidak. Data setiap tahun ajaran dan semester disimpan terpisah, jadi tetap bisa dibuka sebagai arsip.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-24 px-4 py-20 sm:px-6">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <p className="font-display text-sm font-bold text-primary-600">FAQ</p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">Yang sering ditanyakan</h2>
          <p className="mt-4 text-lg text-ink-soft">Masih bingung? Tanyakan langsung ke admin atau operator sekolahmu.</p>
        </div>
        <div className="space-y-3">
          {FAQS.map((item) => (
            <details key={item.q} className="group rounded-3xl bg-white shadow-card open:ring-2 open:ring-secondary-300">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 font-display font-bold [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary-300 text-secondary-950 transition group-open:rotate-45">
                  <span className="text-xl leading-none" aria-hidden>
                    +
                  </span>
                </span>
              </summary>
              <p className="px-6 pb-6 leading-relaxed text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CallToAction() {
  return (
    <section className="px-3 pb-10 sm:px-6">
      <div className="relative mx-auto grid max-w-7xl overflow-hidden rounded-[40px] bg-secondary-300 md:grid-cols-[1.5fr_1fr]">
        <div className="px-6 py-12 sm:px-12 sm:py-14">
          <p className="font-display text-sm font-bold text-secondary-900">Ayo mulai</p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-secondary-950 sm:text-5xl">
            Siap belajar bareng Foxy?
          </h2>
          <p className="mt-4 max-w-lg text-lg text-secondary-950/75">
            Masuk dengan akun dari sekolahmu dan lihat apa saja yang menunggumu hari ini.
          </p>
          <ButtonLink href="/login" size="lg" variant="inverted" className="mt-8">
            Masuk sekarang
            <ArrowRight aria-hidden />
          </ButtonLink>
        </div>
        <div className="flex items-end justify-center px-6 pt-2 md:pt-8">
          <Foxy variant="backpack" className="h-56 w-auto sm:h-72" sizes="260px" alt="" />
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="px-4 pt-6 pb-10 sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-ink-muted">
            Platform pembelajaran digital terintegrasi untuk siswa, guru, kurikulum, kepala sekolah, dan admin.
          </p>
        </div>
        <p className="text-sm text-ink-muted">© {new Date().getFullYear()} Vulpia Learning | Developed by Yoni Al’fiani Amalia.</p>
      </div>
    </footer>
  );
}
