"use client";

import { useActionState, useState } from "react";
import { createClassGroup, updateClassGroup } from "@/app/(app)/admin/rombel/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { GRADE_LABEL, GRADES, suggestClassName } from "@/lib/admin/class-groups";
import { submitWith } from "@/lib/form-submit";

export type ClassGroupDefaults = { name: string; gradeLevel: number; majorId: string; room: string; homeroomTeacherId: string };
type Option = { id: string; label: string };

export function ClassGroupForm({
  mode,
  academicYearId,
  classGroupId,
  defaults,
  majors,
  teachers,
  existingNames,
}: {
  mode: "create" | "edit";
  academicYearId?: string;
  classGroupId?: string;
  defaults: ClassGroupDefaults;
  majors: (Option & { code: string })[];
  teachers: Option[];
  existingNames: string[];
}) {
  const [state, action, pending] = useActionState(mode === "create" ? createClassGroup : updateClassGroup, undefined);
  const [grade, setGrade] = useState(defaults.gradeLevel);
  const [majorId, setMajorId] = useState(defaults.majorId);
  const [name, setName] = useState(defaults.name);
  const [nameTouched, setNameTouched] = useState(mode === "edit");
  const errors = state?.errors ?? {};

  const resuggest = (nextGrade: number, nextMajor: string) => {
    if (nameTouched) return;
    setName(suggestClassName(nextGrade, majors.find((m) => m.id === nextMajor)?.code, existingNames));
  };

  const invalid = (field: keyof typeof errors) => ({
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": `${field}-error`,
  });

  return (
    <form onSubmit={submitWith(action)} className="@container space-y-5" noValidate>
      {academicYearId && <input type="hidden" name="academicYearId" value={academicYearId} />}
      {classGroupId && <input type="hidden" name="id" value={classGroupId} />}
      {state?.message && <Alert kind={state.saved ? "success" : "error"}>{state.message}</Alert>}

      <div className="grid gap-5 @md:grid-cols-2">
        <div>
          <Label htmlFor="gradeLevel">Tingkat</Label>
          <Select
            id="gradeLevel"
            name="gradeLevel"
            value={grade}
            onChange={(e) => {
              const next = Number(e.target.value);
              setGrade(next);
              resuggest(next, majorId);
            }}
            {...invalid("gradeLevel")}
          >
            {GRADES.map((g) => (
              <option key={g} value={g}>
                Kelas {GRADE_LABEL[g]}
              </option>
            ))}
          </Select>
          <FieldError id="gradeLevel-error" message={errors.gradeLevel} />
        </div>
        <div>
          <Label htmlFor="majorId">Jurusan</Label>
          <Select
            id="majorId"
            name="majorId"
            value={majorId}
            onChange={(e) => {
              setMajorId(e.target.value);
              resuggest(grade, e.target.value);
            }}
          >
            <option value="">Tanpa jurusan</option>
            {majors.map((m) => (
              <option key={m.id} value={m.id}>
                {m.code} · {m.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="name">Nama rombel</Label>
        <Input
          id="name"
          name="name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setNameTouched(true);
          }}
          {...invalid("name")}
        />
        <p className="mt-1.5 text-xs text-ink-muted">Terisi otomatis dari tingkat dan jurusan, boleh diubah.</p>
        <FieldError id="name-error" message={errors.name} />
      </div>

      <div className="grid gap-5 @md:grid-cols-2">
        <div>
          <Label htmlFor="homeroomTeacherId">Wali kelas</Label>
          <Select id="homeroomTeacherId" name="homeroomTeacherId" defaultValue={defaults.homeroomTeacherId} {...invalid("homeroomTeacherId")}>
            <option value="">Belum ditentukan</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
          <FieldError id="homeroomTeacherId-error" message={errors.homeroomTeacherId} />
        </div>
        <div>
          <Label htmlFor="room">Ruang kelas</Label>
          <Input id="room" name="room" defaultValue={defaults.room} placeholder="R. 101" {...invalid("room")} />
          <FieldError id="room-error" message={errors.room} />
        </div>
      </div>

      <div className="border-t border-line pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? "Menyimpan..." : mode === "create" ? "Buat rombel" : "Simpan perubahan"}
        </Button>
      </div>
    </form>
  );
}
