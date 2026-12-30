"""Every sound effect in the game. `SOUNDS` in common.py lists them, and how loud each one is."""
from body import Body
from machine import Machine
from spring import Spring


def make():
    return {**Body().make(), **Machine().make(), **Spring().make()}
