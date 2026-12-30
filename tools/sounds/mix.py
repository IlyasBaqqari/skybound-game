"""Mix: the best of the other banks. Kinetic for powers, with the chain and charging from Natural, the
chest from Crisp, and from Cinematic everything that's done with a body: running, jumping, swimming,
flying and pressing buttons."""
from cinematic import Cinematic
from crisp import Crisp
from kinetic import Kinetic
from natural import Natural

TITLE = 'Mix'


def make():
    natural, screen = Natural().make(), Cinematic().make()
    s = Kinetic().make()
    # Two powers that wind up differently can be told apart with your eyes shut.
    dash = {'charge_dash': s['charge'], 'dash_one': s['stage_one'], 'dash_two': s['stage_two']}
    # Flow Charge itself is a cousin of the bolt that fills it, so it stays with Kinetic.
    chain = {k: v for k, v in natural.items() if k.startswith('flow_') and k not in ('flow_charge', 'flow_hum', 'flow_end')}
    jump = {k: natural[k] for k in ('charge', 'stage_one', 'stage_two', 'super_jump', 'jump_banked', 'jump_held', 'jump_faded')}
    body = Cinematic()
    moving = {k: screen[k] for k in (*body.feet(), *body.water(), *body.flying(), *body.menus(), 'land_heavy', 'suit_open')}
    # Notes that are really struck make a better jingle than a synth.
    return {**s, **dash, **chain, **jump, **moving, 'piece': natural['piece'], 'gear_found': Crisp().make()['gear_found']}
