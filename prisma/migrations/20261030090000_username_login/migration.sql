-- Login memakai username buatan admin, email tidak dipakai lagi
ALTER TABLE "User" ADD COLUMN "username" TEXT;

UPDATE "User" SET "username" = lower(
  CASE
    WHEN 'SISWA'::"Role" = ANY("roles") AND "nomorInduk" IS NOT NULL THEN "nomorInduk"
    WHEN "email" IS NOT NULL THEN split_part("email", '@', 1)
    ELSE "id"
  END
);

ALTER TABLE "User" ALTER COLUMN "username" SET NOT NULL;
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

DROP INDEX "User_email_key";
ALTER TABLE "User" DROP COLUMN "email";
