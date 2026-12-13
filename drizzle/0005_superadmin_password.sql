ALTER TABLE raport_google_admins ADD COLUMN password_hash TEXT;
--> statement-breakpoint
ALTER TABLE raport_google_admins ADD COLUMN password_salt TEXT;
