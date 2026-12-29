"""Tâche GitHub : ajoute au PEA de VAULT les opérations reçues chiffrées.

Sans message, affiche la clé publique à ranger dans pont/cle-publique.txt.
Le journal de la tâche est public : rien de personnel n'y est écrit, pas même un nombre d'opérations.
"""
import datetime as dt
import json
import os
import re
import sys
import urllib.parse
import urllib.request

from coffre import cle_publique, dechiffrer

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOITE, BOITEI, MAX = "vault-pea", "vault-investir", 8500  # mêmes valeurs que dans pea.js
NON_MAX = 60
REGLAGES = ("prevu", "part", "poche", "ligne", "lignes", "potentiel", "perte")


def gas_url():
    if os.environ.get("GAS_URL"):
        return os.environ["GAS_URL"]
    with open(os.path.join(RACINE, "app.js"), encoding="utf-8") as f:
        return re.search(r"const GAS='([^']+)'", f.read()).group(1)


def lire(url, cle):
    with urllib.request.urlopen(url + "?" + urllib.parse.urlencode({"action": "read", "key": cle}), timeout=90) as r:
        return json.loads(r.read().decode())


def ecrire(url, cle, liste):
    corps = json.dumps({"action": "manual_save", "list": liste, "key": cle}).encode()
    req = urllib.request.Request(url, data=corps, headers={"Content-Type": "text/plain;charset=utf-8"})
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.loads(r.read().decode())


def taille(liste):
    return len(json.dumps(liste, ensure_ascii=False, separators=(",", ":")))


def nouvelles(connues, recues, non):
    """Écarte ce qui est déjà noté : même identifiant, opération supprimée dans VAULT, ou même titre, même sens
    et même quantité à trois jours près sous un autre identifiant (saisie à la main, fichier CSV, portefeuille
    Parqet recréé). Tout l'historique est envoyé à chaque fois : un identifiant reçu n'est donc pas un double."""
    ids, pris, neuves = {o[0] for o in connues}, {o[0] for o in recues}, []
    jour = lambda o: dt.date.fromisoformat(o[1])
    valeur = lambda o: o[5] or o[6]
    for o in recues:
        if o[0] in ids or o[0] in non:
            continue
        ids.add(o[0])
        double = next((x for x in connues if x[0] not in pris and x[2:4] == o[2:4]
                       and abs((jour(x) - jour(o)).days) <= 3 and abs(valeur(x) / valeur(o) - 1) < 0.01), None)
        if double:
            pris.add(double[0])
        else:
            neuves.append(o)
    return neuves


def valide(o):
    return (isinstance(o, list) and len(o) == 8 and re.fullmatch(r"pq-[A-Za-z0-9_]{1,60}", o[0]) and re.fullmatch(r"\d{4}-\d\d-\d\d", o[1])
            and o[2] in "avds" and (o[2] == "s" and o[3] == "" or re.fullmatch(r"[A-Z]{2}[A-Z0-9]{9}\d", o[3]))
            and all(isinstance(v, (int, float)) and v >= 0 for v in o[5:]) and (o[5] or o[6]) > 0)


def fusionner(manuel, msg, maintenant):
    boite = next((e for e in manuel if e.get("id") == BOITE), None) or {}
    journal = next((e for e in manuel if e.get("id") == BOITEI), None)
    recu = msg.get("investir")
    if recu and (not journal or recu["jour"] >= journal.get("jour", "")):
        journal = {k: recu[k] for k in ("num", "jour", "z")}
    ligne = lambda ident, o: {"id": ident, "acct": "Revolut_Robo", "side": "buy", "sym": "PEA", "qty": 1, "price": 0, "date": maintenant, **o}
    ops, non = boite.get("ops") or [], boite.get("non") or []
    recues = msg.get("ops") or []
    if not all(valide(o) for o in recues):
        raise ValueError
    ops = ops + nouvelles(ops, recues, set(non))
    # un réglage déjà choisi dans VAULT n'est jamais remplacé
    regl = {k: v for k, v in (msg.get("regl") or {}).items() if k in REGLAGES and isinstance(v, (int, float)) and v > 0}
    # corrections [clé, ancienne valeur, nouvelle] : sans effet si le réglage a été changé dans VAULT entre-temps
    actuels = dict(boite.get("regl") or {})
    for cle, avant, apres in msg.get("corrections") or []:
        if cle in REGLAGES and actuels.get(cle) == avant and apres > 0:
            actuels[cle] = apres
    lu = msg.get("lu") or boite.get("lu") or ""
    liste = [e for e in manuel if e.get("id") not in (BOITE, BOITEI)]
    liste.append(ligne(BOITE, {"ops": ops, "regl": {**regl, **actuels}, "non": non[-NON_MAX:], "lu": lu}))
    if journal:
        complet = liste + [ligne(BOITEI, {k: journal[k] for k in ("num", "jour", "z")})]
        if taille(complet) <= MAX:
            liste = complet
    return liste


def main():
    cle, message = os.environ.get("VAULT_KEY", ""), os.environ.get("MESSAGE", "").strip()
    if not cle:
        sys.exit("Le secret VAULT_KEY manque.")
    if not message:
        print("Clé publique :", cle_publique(cle))
        return
    etape = "déchiffrement"
    try:
        msg = dechiffrer(message, cle)
        etape = "lecture"
        url = gas_url()
        j = lire(url, cle)
        if j.get("status") != "ok" or not isinstance(j.get("manual"), list):
            raise ValueError
        etape = "fusion"
        liste = fusionner(j["manual"], msg, dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))
        etape = "écriture"
        if ecrire(url, cle, liste).get("status") != "ok":
            raise ValueError
    except Exception as x:  # le détail pourrait contenir des données : seul le type est affiché
        sys.exit(f"Échec, étape : {etape} ({type(x).__name__}).")
    print("PEA à jour.")


if __name__ == "__main__":
    main()
