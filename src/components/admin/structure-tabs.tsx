import { FilterChips } from "@/components/ui/filter-chips";

/** Rombel dan jurusan dikelola berdampingan karena rombel selalu memakai jurusan */
export function StructureTabs({ active }: { active: "rombel" | "jurusan" }) {
  return (
    <div className="mb-6">
      <FilterChips
        label="Bagian kelas dan rombel"
        surface="white"
        chips={[
          { key: "rombel", label: "Rombel", href: "/admin/rombel", active: active === "rombel" },
          { key: "jurusan", label: "Jurusan", href: "/admin/rombel/jurusan", active: active === "jurusan" },
        ]}
      />
    </div>
  );
}
