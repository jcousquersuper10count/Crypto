"""Convertit les opérations lues dans Parqet et les envoie, chiffrées, à la tâche « PEA ».

    python pont/envoyer.py activites.json [--sous-compte ID] [--ajouter ID ...] [--investir journal.json] [--essai]

activites.json : liste d'opérations, telles que Parqet les renvoie (champ « activities »).
Parqet ne dit pas toujours quel compte Trade Republic est concerné. Sans sous-compte PEA, sont retenus :
les achats de titres éligibles jamais détenus avant l'ouverture du PEA, les ventes et dividendes de ces titres,
et les versements dont le libellé cite le PEA. Trade Republic alimente le PEA ordre par ordre : un retrait et un
versement du même montant, à la même seconde, sont un virement du compte courant vers le PEA, et l'achat qui les
précède est un achat du PEA. Un versement seul reste sur le compte courant : il est affiché, pas envoyé. Le reste est listé « à trancher » et n'est pas envoyé.
Une fois la réponse connue, --ajouter force l'envoi d'une opération.
"""
import argparse
import datetime as dt
import json
import os
import re
import subprocess

from coffre import chiffrer

ICI = os.path.dirname(os.path.abspath(__file__))
OUVERTURE = "2026-12-24"
ETFS = {"IE0002XZSHO1", "FR001400U5Q4", "FR0013412020"}
TYPES = {"buy": "a", "sell": "v", "dividend": "d", "deposit": "s"}


def convertir(a):
    t, titre = TYPES[a["type"]], a["holdingAssetType"] == "security"
    ident = "pq-" + re.sub(r"[^A-Za-z0-9_]", "", a["id"].removeprefix("cpa_"))
    somme = t in "ds"
    montant = abs(a.get("amountNet") if a.get("amountNet") is not None else a["amount"])
    return [ident, a["datetime"][:10], t, a["asset"]["isin"] if titre else "", "",
            0 if somme else abs(a["shares"]), montant if somme else a["price"], 0 if somme else round((a.get("fee") or 0) + (a.get("tax") or 0), 4)]


def heure(a):
    return dt.datetime.fromisoformat(a["datetime"].replace("Z", "+00:00"))


def virements(activites):
    """Versements qui ont un retrait jumeau : même montant, à 2 secondes près."""
    retraits = [a for a in activites if a["type"] == "withdrawal"]
    trouves = []
    for d in (a for a in activites if a["type"] == "deposit"):
        r = next((r for r in retraits if r["amount"] == d["amount"] and abs((heure(r) - heure(d)).total_seconds()) <= 2), None)
        if r:
            retraits.remove(r)
            trouves.append(d)
    return trouves


def finance(achat, vers):
    """L'achat est-il payé par un de ces virements ? Le PEA peut déjà contenir un petit reste d'espèces."""
    return any(0 <= (heure(v) - heure(achat)).total_seconds() <= 60 and 0 <= achat["amountNet"] - v["amount"] <= 2 for v in vers)


def trier(activites, univers, sous_compte=None, forces=()):
    """Renvoie (opérations du PEA, opérations à trancher)."""
    eligibles = set(univers) | ETFS
    # les espèces en miroir d'un achat ou d'un dividende sont déjà comptées avec le titre
    utiles = [a for a in activites if a["type"] in TYPES and (a["holdingAssetType"] == "security") == (a["type"] != "deposit")]
    avant = {a["asset"]["isin"] for a in utiles if a["type"] == "buy" and a["datetime"][:10] < OUVERTURE}
    vers = virements([a for a in activites if a["datetime"][:10] >= OUVERTURE])
    recus = {a["id"] for a in vers}
    pea, doute, detenus = [], [], set()
    for a in sorted(utiles, key=lambda a: a["datetime"]):
        if a["datetime"][:10] < OUVERTURE:
            continue
        isin = a["asset"].get("isin")
        if a["id"] in forces:
            oui = True
        elif sous_compte:
            oui = a.get("subAccount") == sous_compte
        elif a["type"] == "deposit":
            oui = a["id"] in recus or bool(re.search(r"\bpea\b", a.get("description") or "", re.I))
        elif a["type"] == "buy":
            oui = True if finance(a, vers) else None if isin in avant else True if isin in eligibles else None
        else:
            oui = True if isin in detenus and isin not in avant else False if isin in avant and isin not in detenus else None
        if oui and a["type"] == "buy":
            detenus.add(isin)
        if oui:
            pea.append(convertir(a))
        elif oui is None:
            doute.append(a)
    return pea, doute


def main():
    p = argparse.ArgumentParser()
    p.add_argument("activites")
    p.add_argument("--sous-compte")
    p.add_argument("--ajouter", nargs="*", default=[])
    p.add_argument("--investir")
    p.add_argument("--regler", nargs="*", default=[], help="réglages pas encore choisis dans VAULT, ex. prevu=1000")
    p.add_argument("--corriger", nargs="*", default=[], help="remplace un réglage envoyé auparavant, ex. prevu=1000:2000")
    p.add_argument("--essai", action="store_true", help="n'envoie rien")
    o = p.parse_args()
    with open(o.activites, encoding="utf-8") as f:
        act = json.load(f)
    act = act.get("activities", act) if isinstance(act, dict) else act
    with open(os.path.join(ICI, "..", "data", "pea_univers.json"), encoding="utf-8") as f:
        ops, doute = trier(act, json.load(f), o.sous_compte, set(o.ajouter))
    msg = {"ops": ops, "lu": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
    if o.regler:
        msg["regl"] = {k: float(v) for k, v in (x.split("=") for x in o.regler)}
    if o.corriger:
        msg["corrections"] = [[k, *map(float, v.split(":"))] for k, v in (x.split("=") for x in o.corriger)]
    if o.investir:
        with open(o.investir, encoding="utf-8") as f:
            msg["investir"] = json.load(f)
    print("PEA :", *ops, sep="\n  ")
    print("À trancher :", *[(a["id"], a["type"], a["datetime"][:10], a["asset"].get("isin"), a.get("amount"), a.get("description")) for a in doute], sep="\n  ")
    gardes = {x[0] for x in ops}
    print("Versements restés sur le compte courant :", *[(a["id"], a["datetime"][:10], a["amount"]) for a in act
          if a["type"] == "deposit" and a["datetime"][:10] >= OUVERTURE and convertir(a)[0] not in gardes], sep="\n  ")
    if o.essai:
        return
    with open(os.path.join(ICI, "cle-publique.txt"), encoding="utf-8") as f:
        corps = {"ref": "main", "inputs": {"message": chiffrer(msg, f.read().strip())}}
    subprocess.run(["gh", "api", "-X", "POST", "repos/jcousquersuper10count/crypto/actions/workflows/pea.yml/dispatches", "--input", "-"],
                   input=json.dumps(corps), text=True, check=True)
    print("Envoyé.")


if __name__ == "__main__":
    main()
