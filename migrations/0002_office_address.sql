UPDATE site_settings SET value='27-01-202, Balaji Nagar, Nellore, Andhra Pradesh 524002' WHERE key='address' AND value='27-01-202, Balaji Nagar';
UPDATE site_settings SET value=CAST(value AS INTEGER)+1 WHERE key='revision';
