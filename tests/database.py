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

    def test_export_restore(self):
        restored=sqlite3.connect(':memory:')
        restored.executescript('\n'.join(self.db.iterdump()))
        self.assertEqual(restored.execute('PRAGMA integrity_check').fetchone()[0],'ok')
        self.assertEqual(restored.execute("SELECT value FROM site_settings WHERE key='business_name'").fetchone()[0],'Varaahi Associates')

if __name__ == '__main__': unittest.main()
