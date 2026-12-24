"""Test du robot sur l'historique, avec exactement le même code de décision que le robot en ligne (robot.passage).

    python kronos/robot_test.py DOSSIER --out data/robot_test.json

DOSSIER contient un CSV par paire Binance en USDT (temps en secondes, clôture, volume en USDT), tiré des archives
publiques data.binance.vision. Contrairement au test du radar, l'univers est celui de CHAQUE DATE : les cryptos les plus
échangées sur les 30 jours précédents (180 pour l'élan, 10 pour la tendance), y compris celles qui ont disparu depuis
(LUNA, FTT…). En ligne, le robot tendance prend les 10 plus grosses capitalisations, dont l'historique n'est pas public.
Décision à la clôture du lundi, exécution à la clôture du lendemain. Coût : 0,3 % par ordre.
La protection est vérifiée une fois par jour ici, toutes les 4 heures en ligne.
"""
import argparse, glob, json, os, re, sys
import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import robot  # noqa: E402
from screener import STABLE  # noqa: E402

COUT, UNIVERS = 0.003, 180
FIAT = {"EUR", "GBP", "AUD", "TRY", "BRL", "BIDR", "UST", "USTC", "SUSD", "BKRW", "IDRT", "NGN", "RUB", "UAH", "AEUR", "EURI", "XUSD", "BFUSD", "USDP"}


def charger(dossier):
    prix, vol = {}, {}
    for f in sorted(glob.glob(os.path.join(dossier, "*USDT.csv"))):
        s = os.path.basename(f)[:-8]
        if s in STABLE or s in FIAT or not os.path.getsize(f):
            continue
        d = pd.read_csv(f, header=None, names=["t", "c", "v"]).drop_duplicates("t").sort_values("t")
        d.index = pd.to_datetime(d["t"], unit="s")
        # même nom, autre actif : on sépare après une interruption de cotation (LUNA, changements de valeur nominale)
        trou = d.index.to_series().diff().dt.days.fillna(1)
        saut = d["c"] / d["c"].shift(1)
        n = ((trou > 3) | ((trou > 1) & ((saut > 4) | (saut < 0.2)))).cumsum()
        for i, g in d.groupby(n):
            nom = s if i == 0 else f"{s}#{i}"
            prix[nom], vol[nom] = g["c"], g["v"]
    return pd.DataFrame(prix).sort_index(), pd.DataFrame(vol).sort_index()


def rejouer(px, listes, btc_ok, debut, fin, k, stop=robot.STOP):
    listes, frein, places = listes[k], robot.ROBOTS[k]["frein"], robot.ROBOTS[k]["places"]
    robot_stop, robot.STOP = robot.STOP, stop
    try:
        b = robot.nouveau() | {"usd": 1.0}
        jours = px.index[(px.index >= debut) & (px.index <= fin)]
        courbe, prev = [], None
        for i, d in enumerate(jours):
            ligne = px.loc[d].dropna()
            q = {s: {"mid": v, "bid": v * (1 - COUT), "ask": v * (1 + COUT)} for s, v in ligne.items()}
            for s in b["pos"]:   # plus cotée : soldée au dernier prix connu
                if s not in q:
                    v = b["pos"][s]["prix"]
                    q[s] = {"mid": v, "bid": v * (1 - COUT), "ask": v * (1 + COUT)}
            for s, p in b["pos"].items():  # prix d'archive sûrs : pas de confirmation à attendre
                p["doute"] = q[s]["mid"]
            rev = None
            if prev is not None and (prev.weekday() == 0 or i == 1):
                bloque = frein and not btc_ok[prev]
                rev = {"semaine": str(prev.date()), "liste": [] if bloque else listes[prev]}
            v = robot.passage(b, q, str(d.date()), places, rev)
            robot.suivre(b, v, 1.0, str(d.date()))
            courbe.append((d, v))
            prev = d
    finally:
        robot.STOP = robot_stop
    return bilan(courbe) | {"ordres": b["ordres"], "stops": b["stops"], "limite": b["limite"],
                            "gagnants": round(b["gagnants"] / b["clos"], 3) if b["clos"] else None}, courbe


def bilan(courbe):
    v = np.array([1.0] + [x for _, x in courbe])
    return {"rendement": round(float(v[-1] - 1), 4), "recul_max": round(float((v / np.maximum.accumulate(v) - 1).min()), 4)}


def hebdo(courbe):
    c = courbe[::7]
    if c[-1] != courbe[-1]:
        c = c + [courbe[-1]]
    return [[d.strftime("%Y-%m-%d"), round(float(v), 4)] for d, v in c]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("dossier")
    ap.add_argument("--out", default="data/robot_test.json")
    a = ap.parse_args()
    px, vol = charger(a.dossier)
    m50 = px.rolling(50).mean()
    v30 = px / px.shift(30) - 1
    rang = vol.rolling(30).mean().rank(axis=1, ascending=False)
    ok = (px > m50) & (px.notna().cumsum() >= 120)
    score = v30.where(ok & (rang <= UNIVERS))
    listes = {"elan": {d: list(r.dropna().sort_values(ascending=False).index[:robot.ROBOTS["elan"]["places"]]) for d, r in score.iterrows()},
              "tendance": {d: list(r.index[r]) for d, r in (ok & (rang <= robot.ROBOTS["tendance"]["places"])).iterrows()}}
    btc_ok = px["BTC"] > m50["BTC"]
    fin = px["BTC"].dropna().index[-1]
    btc = px["BTC"]

    def repere(d0, f):
        s = btc[(btc.index >= d0) & (btc.index <= f)]
        return [(d, float(v / s.iloc[0] * (1 - COUT))) for d, v in s.items()]

    periodes = {"Depuis 2021": (pd.Timestamp("2021-03-01"), fin), "3 ans": (fin - pd.Timedelta(days=1095), fin),
                "12 mois": (fin - pd.Timedelta(days=365), fin)}
    out = {"fin": str(fin.date()), "paires": int(px.shape[1]), "univers": UNIVERS, "cout": COUT, "periodes": {}, "annees": {}, "departs": {}}
    for lab, (d0, f) in periodes.items():
        res = {}
        for k in robot.ROBOTS:
            r, cb = rejouer(px, listes, btc_ok, d0, f, k)
            sans, _ = rejouer(px, listes, btc_ok, d0, f, k, stop=9.0)
            res[k] = r | {"sans_protection": {x: sans[x] for x in ("rendement", "recul_max")}, "courbe": hebdo(cb)}
        cb = repere(d0, f)
        res["btc"] = bilan(cb) | {"courbe": hebdo(cb)}
        out["periodes"][lab] = {"debut": str(d0.date()), "res": res}
    for an in range(2021, fin.year + 1):
        d0, f = pd.Timestamp(f"{an}-03-01" if an == 2021 else f"{an}-01-01"), min(fin, pd.Timestamp(f"{an}-12-31"))
        out["annees"][str(an)] = {k: rejouer(px, listes, btc_ok, d0, f, k)[0]["rendement"] for k in robot.ROBOTS} | {"btc": bilan(repere(d0, f))["rendement"]}
    # la question utile pour Julien : après 6 mois, partis n'importe quel mois, où en est-on ?
    deps = [d for d in pd.date_range("2021-03-01", fin - pd.Timedelta(days=182), freq="MS")]
    for k in list(robot.ROBOTS) + ["btc"]:
        rs, lim = [], 0
        for d0 in deps:
            f = d0 + pd.Timedelta(days=182)
            if k == "btc":
                r = bilan(repere(d0, f))
            else:
                r = rejouer(px, listes, btc_ok, d0, f, k)[0]
                lim += r["limite"] is not None
            rs.append(r["rendement"])
        out["departs"][k] = {"n": len(rs), "gagnants": sum(x > 0 for x in rs), "mediane": round(float(np.median(rs)), 4),
                             "pire": min(rs), "meilleur": max(rs), "limite": lim if k != "btc" else None}
    json.dump(out, open(a.out, "w"), ensure_ascii=False, separators=(",", ":"))
    for lab, p in out["periodes"].items():
        print(lab, p["debut"], {k: {x: y for x, y in r.items() if x != "courbe"} for k, r in p["res"].items()})
    print(out["annees"]); print(out["departs"])


if __name__ == "__main__":
    main()
