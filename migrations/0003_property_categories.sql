-- SQLite string literals do not interpret backslash-n as a newline.
-- Normalize the stored separator while preserving any custom categories.
UPDATE site_settings SET value=trim(
 replace(char(10)||replace(value,char(92)||'n',char(10))||char(10),
 char(10)||'Agricultural land'||char(10),char(10)),char(10))
WHERE key='categories';
UPDATE site_settings SET value=CAST(value AS INTEGER)+1 WHERE key='revision';
