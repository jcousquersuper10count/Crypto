"""Tests des règles du robot fictif : python kronos/test_robot.py"""
import json, os, sys, tempfile, unittest
from datetime import datetime, timezone
from unittest import mock

sys.path.insert(0, os.path.dirname(__file__))
import robot  # noqa: E402


def px(**k):
    return {s: {"mid": v, "bid": v * 0.99, "ask": v * 1.01} for s, v in k.items()}


def rev(*liste, motif=None):
    return {"semaine": "2026-12-21", "liste": list(liste), "motif_vide": motif}


class Regles(unittest.TestCase):
    def setUp(self):
        self.b = robot.nouveau() | {"usd": 1000.0}

    def test_achat_paie_l_ecart(self):
        v = robot.passage(self.b, px(A=10), "t0", 5, rev("A"))
        self.assertAlmostEqual(self.b["usd"], 800)
        self.assertAlmostEqual(self.b["pos"]["A"]["q"], 200 / 10.1)
        self.assertAlmostEqual(v, 800 + 200 / 1.01)
        self.assertAlmostEqual(self.b["couts_usd"], 1000 - v)

    def test_protection_depuis_le_plus_haut(self):
        robot.passage(self.b, px(A=10), "t0", 5, rev("A"))
        robot.passage(self.b, px(A=14), "t1", 5)
        robot.passage(self.b, px(A=11.3), "t2", 5)
        self.assertIn("A", self.b["pos"])
        robot.passage(self.b, px(A=11.1), "t3", 5)
        self.assertNotIn("A", self.b["pos"])
        self.assertEqual((self.b["stops"], self.b["clos"], self.b["gagnants"]), (1, 1, 1))

    def test_prix_aberrant_attend_confirmation(self):
        robot.passage(self.b, px(A=10), "t0", 5, rev("A"))
        robot.passage(self.b, px(A=0.1), "t1", 5)
        self.assertEqual(self.b["pos"]["A"]["prix"], 10)
        robot.passage(self.b, px(A=10.2), "t2", 5)   # fausse alerte
        self.assertIn("A", self.b["pos"])
        robot.passage(self.b, px(A=0.1), "t3", 5)
        robot.passage(self.b, px(A=0.1), "t4", 5)    # vrai effondrement
        self.assertNotIn("A", self.b["pos"])

    def test_prix_absent_ne_vend_pas(self):
        robot.passage(self.b, px(A=10), "t0", 5, rev("A"))
        robot.passage(self.b, px(B=1), "t1", 5, rev("B"))
        self.assertIn("A", self.b["pos"])

    def test_frein_vend_tout(self):
        robot.passage(self.b, px(A=10, B=5), "t0", 5, rev("A", "B"))
        robot.passage(self.b, px(A=10, B=5), "t1", 5, rev(motif="frein"))
        self.assertEqual(self.b["pos"], {})
        self.assertEqual(self.b["journal"][-1]["sens"], "attente")

    def test_jamais_de_credit(self):
        robot.passage(self.b, px(A=1, B=1, C=1, D=1, E=1), "t0", 5, rev(*"ABCDE"))
        robot.passage(self.b, px(A=1.4, B=1, C=1, D=1, F=1), "t1", 5, rev(*"ABCDF"))
        self.assertGreaterEqual(self.b["usd"], -1e-9)
        self.assertTrue(all(p["q"] > 0 for p in self.b["pos"].values()))

    def test_revision_une_fois_par_semaine(self):
        now = datetime(2026, 12, 29, 6, tzinfo=timezone.utc)
        r = {"genere": "2026-12-29T05:30:00+00:00", "derniere_cloture": "2026-12-28", "btc_tendance": False,
             "listes": {"A": ["X"]}, "cryptos": {"BTC": {"rang": 1, "ecart50": -0.1}, "ETH": {"rang": 2, "ecart50": 0.1}}}
        self.assertEqual(robot.revision_due(self.b, "elan", r, now)["liste"], [])
        self.assertEqual(robot.revision_due(self.b, "tendance", r, now)["liste"], ["ETH"])
        self.b["semaine"] = "2026-12-21"
        self.assertIsNotNone(robot.revision_due(self.b, "tendance", r, now))
        self.b["semaine"] = "2026-12-28"
        self.assertIsNone(robot.revision_due(self.b, "tendance", r, now))
        self.b["semaine"] = None
        self.assertIsNone(robot.revision_due(self.b, "tendance", r | {"genere": "2026-12-26T05:30:00+00:00"}, now))

    def test_etat_illisible_n_est_pas_ecrase(self):
        with tempfile.TemporaryDirectory() as d:
            f = os.path.join(d, "r.json")
            open(f, "w").write("{coupé")
            with mock.patch.object(sys, "argv", ["robot.py", "--out", f]), self.assertRaises(SystemExit):
                robot.main()
            self.assertEqual(open(f).read(), "{coupé")

    def test_deux_passages_conservent_le_journal(self):
        ici = os.path.join(os.path.dirname(__file__), "..", "data")
        with tempfile.TemporaryDirectory() as d:
            f = os.path.join(d, "r.json")
            radar = json.load(open(os.path.join(ici, "screener.json")))
            radar["genere"] = datetime.now(timezone.utc).isoformat()
            g = os.path.join(d, "s.json")
            json.dump(radar, open(g, "w"))
            q = {s: {"mid": c["prix"], "bid": c["prix"] * .998, "ask": c["prix"] * 1.002} for s, c in radar["cryptos"].items()}
            arg = ["robot.py", "--out", f, "--radar", g, "--etf", os.path.join(ici, "pea.json")]
            with mock.patch.object(sys, "argv", arg), mock.patch.object(robot, "prix_neverless", return_value=q), \
                    mock.patch.object(robot, "usd_par_euro", return_value=1.17):
                robot.main()
                un = json.load(open(f))
                robot.main()
                deux = json.load(open(f))
            self.assertEqual(un["passages"], 1)
            self.assertEqual(deux["passages"], 2)
            for k in robot.ROBOTS:
                self.assertEqual(un["robots"][k]["journal"], deux["robots"][k]["journal"])
            self.assertEqual(un["courbe"][0], deux["courbe"][0])


if __name__ == "__main__":
    unittest.main(warnings="ignore")
