PRAGMA foreign_keys = ON;
CREATE TABLE properties (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
 listing_type TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', location TEXT NOT NULL,
 district TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '',
 latitude REAL, longitude REAL, maps_url TEXT NOT NULL DEFAULT '',
 area_value REAL NOT NULL CHECK(area_value > 0), area_unit TEXT NOT NULL CHECK(area_unit IN ('sq ft','cents','acres','grounds')),
 price REAL CHECK(price >= 0), price_unit TEXT NOT NULL DEFAULT 'total',
 status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','on hold','sold')),
 featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN (0,1)), published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)),
 display_order INTEGER NOT NULL DEFAULT 0, road_width TEXT NOT NULL DEFAULT '', road_access TEXT NOT NULL DEFAULT '', facing TEXT NOT NULL DEFAULT '',
 landmarks TEXT NOT NULL DEFAULT '', approval_details TEXT NOT NULL DEFAULT '', amenities TEXT NOT NULL DEFAULT '', highlights TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_properties_public ON properties(published, display_order, created_at);
CREATE INDEX idx_properties_location ON properties(location);
CREATE TABLE property_media (
 id TEXT PRIMARY KEY, property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
 file_key TEXT NOT NULL UNIQUE, thumb_key TEXT, file_type TEXT NOT NULL CHECK(file_type IN ('image','layout','pdf')),
 mime_type TEXT NOT NULL, alt_text TEXT NOT NULL DEFAULT '', display_order INTEGER NOT NULL DEFAULT 0,
 is_cover INTEGER NOT NULL DEFAULT 0, bytes INTEGER NOT NULL, digest TEXT NOT NULL,
 ready INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(property_id,digest)
);
CREATE INDEX idx_media_property ON property_media(property_id,ready,display_order);
CREATE TABLE layout_plots (
 id TEXT PRIMARY KEY, parent_property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
 plot_number TEXT NOT NULL, dimensions TEXT NOT NULL DEFAULT '', area_value REAL NOT NULL CHECK(area_value > 0),
 area_unit TEXT NOT NULL, price REAL CHECK(price >= 0), facing TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL CHECK(status IN ('available','on hold','sold')), UNIQUE(parent_property_id,plot_number)
);
CREATE TABLE enquiries (
 id TEXT PRIMARY KEY, property_id TEXT REFERENCES properties(id) ON DELETE SET NULL,
 name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', message TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','closed')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_enquiries_date ON enquiries(created_at DESC);
CREATE TABLE admin_users (id TEXT PRIMARY KEY CHECK(id = 'owner'), username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE admin_sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE INDEX idx_session_expiry ON admin_sessions(expires_at);
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX idx_rate_expiry ON rate_limits(expires_at);
CREATE TABLE site_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO site_settings(key,value) VALUES
 ('business_name','Varaahi Associates'),('phone','+919490068400'),('whatsapp','919490068400'),
 ('email','surendratanguturi93@gmail.com'),('address','27-01-202, Balaji Nagar'),('hours','Please call to arrange a visit'),
 ('heading','Your next chapter starts with the right land.'),('about','Explore land and plot opportunities with Varaahi Associates. Contact us to discuss your location, budget and site requirements.'),
 ('categories','Residential plots\nAgricultural land\nCommercial land\nLayout projects\nIndependent sites\nResale plots'),
 ('social_url',''),('office_maps_url',''),('hero_media_id',''),('revision','1');
