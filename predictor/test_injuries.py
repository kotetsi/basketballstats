"""Λίστες τραυματιών EuroCup/GBL → κωδικοί παικτών για το μοντέλο."""
import sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from run import injury_ids  # noqa: E402


class InjuryIds(unittest.TestCase):
    def test_parse(self):
        roster = [('009577', 'BAZINAS', 'PAO'), ('010387', 'PERSIDIS', 'PAO'), ('001932', 'CALATHES', 'PAO'), ('1', 'JONES', 'ARI'), ('2', 'JONES', 'ARI')]
        txt = '\n'.join([
            '# τίτλος', '',
            '2026-12-21 | Bazinas | PAO | - | x',          # σίγουρα εκτός
            '2026-12-21 | Persidis | PAO | ?- | x',        # αμφίβολος: όχι
            '2026-12-21 | Calathes | PAO | + | x',         # επέστρεψε: όχι
            '2026-12-01 | Bazinas | PAO | 2026-12-10 | x', # παλιά επιστροφή: όχι (αλλά η πρώτη γραμμή μετράει)
            '2026-12-21 | Jones | ARI | - | x',            # δύο Jones: αμφίσημο, όχι
        ])
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 't.md'; p.write_text(txt)
            self.assertEqual(injury_ids(p, roster, today='2026-12-23'), {'009577'})
            self.assertEqual(injury_ids(Path(d) / 'none.md', roster), set())

    def test_greek_team(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 't.md'; p.write_text('2026-12-22 | Funderburk | Μύκονος | 2027-01 | x')
            self.assertEqual(injury_ids(p, [('55AFD2FB', 'FUNDERBURK', 'ΜΥΚΟΝΟΣ')], today='2026-12-23'), {'55AFD2FB'})


if __name__ == '__main__':
    unittest.main()
