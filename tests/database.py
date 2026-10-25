"""Exercise the actual migration and restore in SQLite, without external services."""
import pathlib, sqlite3, unittest

class DatabaseTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        for migration in sorted(pathlib.Path('migrations').glob('*.sql')):
            self.db.executescript(migration.read_text(encoding='utf-8'))

    def test_category_migration(self):
        value=self.db.execute("SELECT value FROM site_settings WHERE key='categories'").fetchone()[0]
        self.assertEqual(value.splitlines(), ['Residential plots','Commercial land','Layout projects','Independent sites','Resale plots'])

    def test_constraints_cascade_and_enquiry_retention(self):
        self.db.execute("INSERT INTO properties(id,title,slug,listing_type,location,area_value,area_unit) VALUES ('test','Test','test','Residential plots','Test locality',1200,'sq ft')")
        self.db.execute("INSERT INTO enquiries(id,property_id,name,phone,message) VALUES ('e','test','Test Visitor','9999999999','Test enquiry')")
        self.db.execute("INSERT INTO layout_plots(id,parent_property_id,plot_number,area_value,area_unit,status) VALUES ('p','test','1',1200,'sq ft','available')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE properties SET status='invalid' WHERE id='test'")
        self.db.execute("DELETE FROM properties WHERE id='test'")
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM layout_plots').fetchone()[0],0)
        self.assertIsNone(self.db.execute('SELECT property_id FROM enquiries').fetchone()[0])

    def test_upgrade_preserves_historical_data(self):
        old=sqlite3.connect(':memory:')
        for m in sorted(pathlib.Path('migrations').glob('*.sql')):
            if m.name.startswith('0004'): continue
            old.executescript(m.read_text(encoding='utf-8'))
        old.execute("INSERT INTO properties(id,title,slug,listing_type,location,area_value,area_unit) VALUES ('old','Existing','existing-url','Residential plots','Nellore',1000,'sq ft')")
        old.execute("INSERT INTO enquiries(id,property_id,name,phone,message,status) VALUES ('old-e','old','Existing lead','9999999999','Existing enquiry','contacted')")
        old.executescript(pathlib.Path('migrations/0004_premium_upgrade.sql').read_text(encoding='utf-8'))
        self.assertEqual(old.execute("SELECT slug,archived FROM properties WHERE id='old'").fetchone(),('existing-url',0))
        self.assertEqual(old.execute("SELECT status,lead_status,category FROM enquiries WHERE id='old-e'").fetchone(),('contacted','contacted','property'))
        self.assertEqual(old.execute('SELECT COUNT(*) FROM programmes WHERE enabled=1').fetchone()[0],0)

    def test_visit_cascade_and_submission_uniqueness(self):
        self.db.execute("INSERT INTO enquiries(id,name,phone,message,submission_key) VALUES ('visit-e','Test','9999999999','Test','unique-key')")
        self.db.execute("INSERT INTO site_visits(id,enquiry_id,preferred_date,preferred_time) VALUES ('v','visit-e','2026-11-01','Morning')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO enquiries(id,name,phone,message,submission_key) VALUES ('duplicate','Test','9999999999','Test','unique-key')")
        self.db.execute("DELETE FROM enquiries WHERE id='visit-e'")
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM site_visits').fetchone()[0],0)

    def test_testimonial_requires_permission(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO testimonials(id,name,quote,published) VALUES ('t','Test','Not approved',1)")

    def test_export_restore(self):
        restored=sqlite3.connect(':memory:')
        restored.executescript('\n'.join(self.db.iterdump()))
        self.assertEqual(restored.execute('PRAGMA integrity_check').fetchone()[0],'ok')
        self.assertEqual(restored.execute("SELECT value FROM site_settings WHERE key='business_name'").fetchone()[0],'Varaahi Associates')

if __name__ == '__main__': unittest.main()
