"""Chiffrement entre l'expéditeur (Claude) et la tâche GitHub.

Le dépôt est public : les opérations du PEA n'y passent que chiffrées, dans le paramètre de lancement
de la tâche, jamais dans un fichier. La clé privée est dérivée du secret VAULT_KEY, connu de la seule tâche ;
la clé publique (pont/cle-publique.txt) ne sert qu'à chiffrer.
"""
import base64
import json
import os

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric.x25519 import X25519PrivateKey, X25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF


def _derive(secret, info):
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=info).derive(secret)


def cle_privee(vault_key):
    return X25519PrivateKey.from_private_bytes(_derive(vault_key.encode(), b"vault-pont-v1"))


def cle_publique(vault_key):
    return base64.b64encode(cle_privee(vault_key).public_key().public_bytes_raw()).decode()


def chiffrer(objet, publique_b64):
    pub = base64.b64decode(publique_b64)
    eph = X25519PrivateKey.generate()
    eph_pub = eph.public_key().public_bytes_raw()
    cle = _derive(eph.exchange(X25519PublicKey.from_public_bytes(pub)), b"vault-msg-v1" + eph_pub + pub)
    nonce = os.urandom(12)
    return base64.b64encode(eph_pub + nonce + AESGCM(cle).encrypt(nonce, json.dumps(objet).encode(), None)).decode()


def dechiffrer(message, vault_key):
    brut, prive = base64.b64decode(message), cle_privee(vault_key)
    eph_pub, nonce, corps = brut[:32], brut[32:44], brut[44:]
    pub = prive.public_key().public_bytes_raw()
    cle = _derive(prive.exchange(X25519PublicKey.from_public_bytes(eph_pub)), b"vault-msg-v1" + eph_pub + pub)
    return json.loads(AESGCM(cle).decrypt(nonce, corps, None))
