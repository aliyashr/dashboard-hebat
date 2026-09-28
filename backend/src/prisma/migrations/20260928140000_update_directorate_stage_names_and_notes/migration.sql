UPDATE "programs"
SET "direktorat" = CASE
	WHEN LOWER("direktorat") = LOWER('Bina Talenta Litbang') THEN 'DBTPP'
	WHEN LOWER("direktorat") = LOWER('Hilirisasi & Kemitraan') THEN 'DHK'
	ELSE "direktorat"
END
WHERE LOWER("direktorat") IN (LOWER('Bina Talenta Litbang'), LOWER('Hilirisasi & Kemitraan'));
