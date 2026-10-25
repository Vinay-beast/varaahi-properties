-- Additive upgrade. Existing IDs, slugs, files, enquiries and auth remain intact.
ALTER TABLE properties ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1));
ALTER TABLE properties ADD COLUMN investor_featured INTEGER NOT NULL DEFAULT 0 CHECK(investor_featured IN (0,1));
ALTER TABLE properties ADD COLUMN approval_type TEXT NOT NULL DEFAULT '';
ALTER TABLE properties ADD COLUMN details_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details_json));
CREATE INDEX idx_properties_browse ON properties(published,archived,listing_type,status,price);
CREATE INDEX idx_properties_created ON properties(published,archived,created_at DESC);

ALTER TABLE enquiries ADD COLUMN category TEXT NOT NULL DEFAULT 'general';
ALTER TABLE enquiries ADD COLUMN lead_status TEXT NOT NULL DEFAULT 'new' CHECK(lead_status IN ('new','contacted','follow-up','converted','closed'));
ALTER TABLE enquiries ADD COLUMN notes TEXT NOT NULL DEFAULT '';
ALTER TABLE enquiries ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json));
ALTER TABLE enquiries ADD COLUMN submission_key TEXT;
UPDATE enquiries SET lead_status=status,category=CASE WHEN property_id IS NULL THEN 'general' ELSE 'property' END;
CREATE UNIQUE INDEX idx_enquiry_submission ON enquiries(submission_key) WHERE submission_key IS NOT NULL;
CREATE INDEX idx_enquiry_category_status ON enquiries(category,lead_status,created_at DESC);
CREATE TABLE site_visits (
 id TEXT PRIMARY KEY, enquiry_id TEXT NOT NULL UNIQUE REFERENCES enquiries(id) ON DELETE CASCADE,
 preferred_date TEXT NOT NULL, preferred_time TEXT NOT NULL, visitors INTEGER,
 confirmed_date TEXT NOT NULL DEFAULT '', confirmed_time TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','confirmed','rescheduled','completed','cancelled')),
 notes TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_visits_status_date ON site_visits(status,preferred_date);

CREATE TABLE blog_posts (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, category TEXT NOT NULL DEFAULT 'Property tips',
 excerpt TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', author TEXT NOT NULL DEFAULT '',
 seo_title TEXT NOT NULL DEFAULT '', seo_description TEXT NOT NULL DEFAULT '',
 featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN (0,1)), published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)),
 published_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_blog_public ON blog_posts(published,published_at DESC);
CREATE TABLE testimonials (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, location TEXT NOT NULL DEFAULT '', quote TEXT NOT NULL,
 rating INTEGER CHECK(rating BETWEEN 1 AND 5), property_id TEXT REFERENCES properties(id) ON DELETE SET NULL,
 consent_confirmed INTEGER NOT NULL DEFAULT 0 CHECK(consent_confirmed IN (0,1)),
 published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)), display_order INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(published=0 OR consent_confirmed=1)
);
CREATE INDEX idx_testimonials_public ON testimonials(published,display_order);
CREATE TABLE programmes (
 slug TEXT PRIMARY KEY, title TEXT NOT NULL, eyebrow TEXT NOT NULL DEFAULT '', introduction TEXT NOT NULL DEFAULT '',
 body TEXT NOT NULL DEFAULT '', faqs_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(faqs_json)),
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)), display_order INTEGER NOT NULL DEFAULT 0,
 seo_description TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO programmes(slug,title,eyebrow,introduction,body,display_order) VALUES
 ('landowners','Landowner partnerships','A conversation about your land','Tell us about your land and the collaboration you would like to explore.','Share the location, area and intended scope. We will discuss whether there is a suitable next step. Any collaboration is subject to review and mutually agreed terms. No development outcome or return is guaranteed.',1),
 ('channel-partners','Channel partners','Connect with Varaahi','Brokers and property professionals can register interest in working together.','Tell us where you operate and how you would like to collaborate. Eligibility, scope and commercial terms are discussed individually. No commission or benefit is promised by submitting this form.',2),
 ('referrals','Refer someone','Make an introduction','Know someone looking for a plot or property? Make an introduction with their permission.','Please obtain the prospective buyer’s consent before sharing their contact details. We will use those details only to follow up on this introduction. No referral reward is offered unless separately agreed by the business.',3),
 ('investors','Investor enquiries','Consider your next move','Explore available properties and discuss your priorities with us.','Consider your intended use, budget, location and the information you need to verify. Property values and outcomes are uncertain. This page does not offer investment advice or guaranteed appreciation. Obtain independent professional advice appropriate to your circumstances.',4),
 ('nri','NRI assistance','A conversation, wherever you are','Connect with us remotely to discuss property information and available viewing options.','Tell us your preferred contact time and the property you are interested in. Ask which documents are available for review and whether a remote viewing can be arranged. Please do not upload passports, PAN details or identity documents. Seek independent legal and tax advice for your circumstances.',5),
 ('senior-living','Senior living enquiries','Explore your requirements','Share your senior-friendly property or collaboration requirements.','This page is an enquiry channel only. It does not represent an operating senior-living facility or guarantee accessibility, care or medical services. Any relevant property information must be confirmed individually.',6),
 ('corporate','Corporate partnerships','Let’s discuss possibilities','Organisations can contact us about property requirements or potential collaboration.','Share your organisation, area of interest and preferred way to connect. No existing corporate relationship, employee benefit or programme is implied. Any arrangement is subject to discussion and written terms.',7),
 ('advisory','Property guidance enquiries','Ask the next question','Discuss the property information you need for your next step.','Ask about available listings, locations, site visits and documentation to request. This enquiry service does not imply legal, tax or certified valuation expertise. Consult a qualified independent professional for those matters.',8);

CREATE TABLE content_media (
 id TEXT PRIMARY KEY, owner_type TEXT NOT NULL CHECK(owner_type IN ('blog','testimonial')),
 owner_id TEXT NOT NULL, file_key TEXT NOT NULL UNIQUE, thumb_key TEXT, mime_type TEXT NOT NULL,
 alt_text TEXT NOT NULL, display_order INTEGER NOT NULL DEFAULT 0, is_cover INTEGER NOT NULL DEFAULT 0,
 bytes INTEGER NOT NULL, digest TEXT NOT NULL, ready INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(owner_type,owner_id,digest)
);
CREATE INDEX idx_content_media_owner ON content_media(owner_type,owner_id,ready);
INSERT OR IGNORE INTO site_settings(key,value) VALUES
 ('hero_description','Find a place for your plans. Explore residential plots, commercial land and layout projects, then talk to us about your next step.'),
 ('home_sections','featured,categories,about,locations,programmes,testimonials,blog,faqs,cta'),
 ('home_faqs','[{"question":"How can I arrange a site visit?","answer":"Choose a property and send a visit request, or call us. Your preferred time is a request until the owner confirms it."},{"question":"Where can I find prices and brochures?","answer":"Published property pages show the price when disclosed and any available brochures. Contact us for the latest availability and details."},{"question":"Can I enquire without creating an account?","answer":"Yes. Use the enquiry form, call or WhatsApp us. No customer account is required."}]'),
 ('about_mission',''),('about_vision',''),('about_values',''),('about_team',''),('about_milestones',''),('about_why',''),('about_approach',''),('about_guidance',''),('about_achievements',''),
 ('footer_text','Land and plot opportunities. A personal conversation about your next chapter.'),
 ('default_seo_description','Explore residential plots, commercial land and layout projects with Varaahi Associates. Contact our Nellore office to discuss your requirements.'),
 ('blog_categories','Land buying guides'||char(10)||'Location guides'||char(10)||'Documentation'||char(10)||'Property tips'||char(10)||'Company updates');
UPDATE site_settings SET value=CAST(value AS INTEGER)+1 WHERE key='revision';
