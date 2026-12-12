import { startTransition, type FormEvent } from "react";

/**
 * Kirim lewat onSubmit supaya isian tidak dikosongkan React saat validasi gagal.
 * Tombol yang ditekan ikut terkirim, jadi satu form bisa punya tombol "draf" dan "terbitkan".
 */
export function submitWith(action: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter instanceof HTMLButtonElement ? submitter : null);
    startTransition(() => action(formData));
  };
}
