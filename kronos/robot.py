"""Robot VAULT : trading entièrement automatique, en argent fictif (aucun ordre réel, aucun accès à un compte).

Toutes les 4 heures (.github/workflows/robot.yml), il lit les prix d'achat et de vente affichés par Neverless,
surveille ses positions, et « exécute » ses ordres à ces prix. L'écart achat/vente est donc payé pour de vrai.

Deux robots tournent côte à côte, avec des règles fixées avant leur test et jamais ajustées après coup :
- tendance : parmi les 10 plus grosses cryptos, il garde celles qui sont au-dessus de leur moyenne 50 jours,
  10 % du capital chacune ;
- élan     : la règle du radar (kronos/screener.py), soit les 5 cryptos en plus forte hausse sur 30 jours,
  20 % chacune, et rien si le Bitcoin est sous sa moyenne 50 jours.
Règles communes :
- révision une fois par semaine, sur la clôture du lundi (et au tout premier passage) ;
- protection : une position est vendue dès qu'elle perd 20 % depuis son plus haut depuis l'achat ;
  la somme reste en dollars stables jusqu'à la révision suivante ;
- pas de levier ; une ligne n'est rééquilibrée que si elle s'écarte de sa cible de plus de 3 % du capital.
Repères partis le même jour avec la même somme : Bitcoin et ETF Monde (WPEA), conservés sans bouger.

Test sur l'historique : kronos/robot_test.py. L'élan y perd presque tout (voir data/robot_test.json) ;
il reste suivi parce que la liste d'achat du radar repose sur lui.

La limite de perte de Julien (-20 % du capital) n'arrête pas le test : sa date est notée, pour savoir
quand elle aurait mis fin à l'essai avec de l'argent réel.

État et journal : data/robot.json. Ce qui est écrit n'est jamais recalculé.
"""
import argparse, json, os, sys, time, urllib.request
from datetime import date, datetime, timedelta, timezone

CAPITAL, STOP, SEUIL, LIMITE = 1000.0, 0.20, 0.03, -0.20
SAUT = 0.5            # variation entre deux passages au-delà de laquelle le prix doit être confirmé au passage suivant
RADAR_MAX_H = 48      # au-delà, le radar est trop ancien pour décider d'un achat
JOURNAL_MAX, COURBE_FINE = 400, 180
ROBOTS = {"tendance": {"nom": "Robot tendance", "places": 10, "frein": False},
          "elan": {"nom": "Robot élan", "places": 5, "frein": True}}


def nouveau():
    return {"usd": None, "pos": {}, "semaine": None, "ordres": 0, "gagnants": 0, "clos": 0, "couts_usd": 0.0,
            "stops": 0, "limite": None, "pire": 0.0, "plus_haut": None, "journal": []}


def valeur(b):
    return b["usd"] + sum(p["q"] * p["prix"] for p in b["pos"].values())


def _vendre(b, s, px, quand, motif, part=1.0):
    """part : fraction de la ligne vendue."""
    p = b["pos"][s]
    q = p["q"] * part
    prix = px[s]["bid"] if s in px else p["prix"]
    recu, cout = q * prix, p["cout"] * part
    b["usd"] += recu
    b["couts_usd"] += q * max(0.0, (px[s]["mid"] if s in px else prix) - prix)
    b["ordres"] += 1
    e = {"t": quand, "sens": "vente", "s": s, "usd": round(recu, 2), "prix": prix, "gain": round(recu / cout - 1, 4), "motif": motif}
    if part >= 1:
        b["clos"] += 1
        b["gagnants"] += recu > cout
        del b["pos"][s]
    else:
        p["q"] -= q
        p["cout"] -= cout
        e["partiel"] = True
    b["journal"].append(e)


def _acheter(b, s, usd, px, quand, motif):
    usd = min(usd, b["usd"])
    if usd <= 0:
        return
    prix, mid = px[s]["ask"], px[s]["mid"]
    q = usd / prix
    b["usd"] -= usd
    b["couts_usd"] += q * max(0.0, prix - mid)
    b["ordres"] += 1
    p = b["pos"].get(s)
    if p:
        p["q"] += q
        p["cout"] += usd
    else:
        b["pos"][s] = {"q": q, "cout": usd, "prix": mid, "haut": mid, "depuis": quand}
    b["journal"].append({"t": quand, "sens": "achat", "s": s, "usd": round(usd, 2), "prix": prix, "motif": motif})


def passage(b, px, quand, places, revision=None):
    """Un passage du robot. px : {crypto: {bid, ask, mid}}.
    revision : None, ou {"semaine", "liste", "motif_vide"} quand la sélection doit être revue."""
    if b["usd"] is None:
        raise ValueError("robot sans capital")
    fiables = {}
    for s, p in b["pos"].items():
        c = px.get(s)
        if not c:
            continue
        if abs(c["mid"] / p["prix"] - 1) > SAUT and not (p.get("doute") and abs(c["mid"] / p["doute"] - 1) <= SAUT):
            p["doute"] = c["mid"]  # saut suspect : on attend que le passage suivant le confirme
            continue
        p.pop("doute", None)
        p["prix"] = c["mid"]
        p["haut"] = max(p["haut"], c["mid"])
        fiables[s] = c
    # 1) protection
    for s in list(b["pos"]):
        p = b["pos"][s]
        if s in fiables and p["prix"] <= p["haut"] * (1 - STOP):
            _vendre(b, s, fiables, quand, "protection")
            b["stops"] += 1
    # 2) révision hebdomadaire
    if revision:
        b["semaine"] = revision["semaine"]
        liste = [s for s in revision["liste"] if s in px and (s not in b["pos"] or s in fiables)]
        for s in list(b["pos"]):
            if s not in liste and s in fiables:
                _vendre(b, s, fiables, quand, revision.get("motif_vide") or "sortie de la sélection")
        eq = valeur(b)
        for s in liste:  # d'abord les allègements, qui libèrent de quoi acheter
            if s in b["pos"]:
                v = b["pos"][s]["q"] * b["pos"][s]["prix"]
                if v - eq / places > SEUIL * eq:
                    _vendre(b, s, fiables, quand, "rééquilibrage", 1 - eq / places / v)
        for s in liste:
            v = b["pos"][s]["q"] * b["pos"][s]["prix"] if s in b["pos"] else 0.0
            if eq / places - v > SEUIL * eq:
                _acheter(b, s, eq / places - v, px, quand, "rééquilibrage" if v else "sélection")
        if not revision["liste"]:
            b["journal"].append({"t": quand, "sens": "attente", "motif": revision.get("motif_vide") or "aucune crypto éligible"})
    return valeur(b)


def suivre(b, v, base, quand):
    """Pire recul et date de la limite de perte (v et base dans la même monnaie)."""
    b["plus_haut"] = max(b["plus_haut"] or base, v)
    b["pire"] = round(min(b["pire"], v / b["plus_haut"] - 1), 4)
    if b["limite"] is None and v / base - 1 <= LIMITE:
        b["limite"] = quand


# ---------- données du jour ----------

def get(url):
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "vault-robot/1.0"}), timeout=30) as r:
                return json.loads(r.read().decode())
        except Exception:
            if i == 2:
                raise
            time.sleep(3 * (i + 1))


def prix_neverless():
    out = {}
    for k, v in get("https://neverless.com/api/trading/public/prices")["prices"].items():
        if v.get("assetType") != "CRYPTO" or not k.endswith("/USD"):
            continue
        try:
            c = {"bid": float(v["bid"]["price"]), "ask": float(v["ask"]["price"]), "mid": float(v["midMarket"]["price"])}
        except (KeyError, TypeError, ValueError):
            continue
        if 0 < c["bid"] <= c["ask"] and c["mid"] > 0 and c["ask"] / c["bid"] < 1.2:
            out[k.split("/")[0]] = c
    return out


def usd_par_euro():
    return 1 / float(get("https://api.exchange.coinbase.com/products/USDT-EUR/ticker")["price"])


def lire(p):
    try:
        with open(p) as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def selection(k, radar):
    c = radar["cryptos"]
    if k == "elan":
        return list(radar["listes"]["A"])  # sans le frein Bitcoin, appliqué dans revision_due
    grosses = sorted((s for s in c if c[s].get("rang")), key=lambda s: c[s]["rang"])[:ROBOTS[k]["places"]]
    return [s for s in grosses if (c[s].get("ecart50") or 0) > 0]


def revision_due(b, k, radar, now):
    """La révision suit la clôture du lundi ; si le radar du mardi manque, elle se fait dès le suivant."""
    if (now - datetime.fromisoformat(radar["genere"])).total_seconds() > RADAR_MAX_H * 3600:
        return None
    d = date.fromisoformat(radar["derniere_cloture"])
    sem = (d - timedelta(days=d.weekday())).isoformat()
    if b["semaine"] == sem:
        return None
    frein = ROBOTS[k]["frein"] and not radar["btc_tendance"]
    return {"semaine": sem, "liste": [] if frein else selection(k, radar),
            "motif_vide": "Bitcoin sous sa moyenne 50 jours" if frein else None}


def alleger(courbe):
    """Tous les passages récents, puis un seul point par jour (le dernier) au-delà."""
    vieux, recents = courbe[:-COURBE_FINE], courbe[-COURBE_FINE:]
    jours = {}
    for p in vieux:
        jours[p[0][:10]] = p
    return list(jours.values()) + recents


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data/robot.json")
    ap.add_argument("--radar", default="data/screener.json")
    ap.add_argument("--etf", default="data/pea.json")
    a = ap.parse_args()
    st = lire(a.out)
    if st is None and os.path.exists(a.out):
        sys.exit("data/robot.json illisible : arrêt, pour ne pas effacer l'historique du robot.")
    radar = lire(a.radar)
    now = datetime.now(timezone.utc)
    quand = now.isoformat(timespec="minutes")
    px, fx = prix_neverless(), usd_par_euro()
    if "BTC" not in px or not 0.7 < fx < 1.7:
        sys.exit("Prix indisponibles : aucun ordre à ce passage.")
    monde = ((lire(a.etf) or {}).get("titres", {}).get("IE0002XZSHO1") or {}).get("price")

    if st is None:
        if not radar or not monde:
            sys.exit("Radar ou ETF Monde indisponible : le robot démarrera au prochain passage.")
        st = {"debut": quand, "capital_eur": CAPITAL, "passages": 0, "courbe": [],
              "reperes": {"btc": CAPITAL * fx / px["BTC"]["ask"], "monde": CAPITAL / monde},
              "robots": {k: nouveau() | {"usd": CAPITAL * fx} for k in ROBOTS}}
    st["regles"] = {"protection": -STOP, "limite": LIMITE}
    st["noms"] = {k: c["nom"] for k, c in ROBOTS.items()}
    point = [quand]
    for k, cfg in ROBOTS.items():
        b = st["robots"][k]
        v = passage(b, px, quand, cfg["places"], revision_due(b, k, radar, now) if radar else None) / fx
        suivre(b, v, CAPITAL, quand)
        b["valeur_eur"] = round(v, 2)
        b["journal"] = b["journal"][-JOURNAL_MAX:]
        point.append(round(v, 2))
    point.append(round(st["reperes"]["btc"] * px["BTC"]["mid"] / fx, 2))
    point.append(round(st["reperes"]["monde"] * monde, 2) if monde else (st["courbe"][-1][4] if st["courbe"] else CAPITAL))
    st["courbe"] = alleger(st["courbe"] + [point])
    st["passages"] += 1
    st["dernier"], st["usd_par_euro"] = quand, round(fx, 5)
    tmp = a.out + ".tmp"
    with open(tmp, "w") as f:
        json.dump(st, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, a.out)
    print(quand, {k: (b["valeur_eur"], sorted(b["pos"])) for k, b in st["robots"].items()}, "BTC", point[3], "Monde", point[4])


if __name__ == "__main__":
    main()
