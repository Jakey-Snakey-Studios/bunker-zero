#!/usr/bin/env python3
"""Bunker Zero audio department: slice/trim/normalise recorded Sonniss sources into sfx/audition/<slot>_<a|b|c>.mp3.
Usage: python -I tools/audition/build_audition.py   (needs ffmpeg + numpy). No synthesis: only trim, pitch/rate, EQ, fade, reverse, loop-crossfade."""
import subprocess, os, sys, json, numpy as np, shutil
LIB = r"C:\Users\jayda\Downloads\Game Assets\Audio"
VA = r"C:\Users\jayda\Downloads\Claude\repos\void-ace\sfx"
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
AUD = os.path.join(REPO, 'sfx', 'audition'); SFX = os.path.join(REPO, 'sfx')
SR = 44100
def P(pack, f): return (pack, f)
def src(rel): return rel if os.path.isabs(rel) else os.path.join(LIB, rel)

# ---- sources (relative to LIB) ----
RS_PULSE = ('Rescopic Sound - Sci-Fi Energy Weapons', 'Weapons/Rescopic Sound - Sci-Fi Energy Weapons/SCIWeap_Shot Pulse YR 05_RSCPC_SFEW.wav')
RS_FLYBY = ('Rescopic Sound - Sci-Fi Energy Weapons', 'Weapons/Rescopic Sound - Sci-Fi Energy Weapons/SCIWeap_Flyby Plasma J 01_RSCPC_SFEW.wav')
BZ_GUN = ('BluezoneCorp - Sci Fi Weapon', 'Weapons/BluezoneCorp - Sci Fi Weapon/Bluezone_BC0295_sci_fi_weapon_gun_shot_008.wav')
BZ_CAN = ('BluezoneCorp - Sci Fi Weapon', 'Weapons/BluezoneCorp - Sci Fi Weapon/Bluezone_BC0295_sci_fi_weapon_cannon_shot_002.wav')
UN_WEAP = ('Unreal SFX - Battle Droid', 'Sci-Fi/Unreal SFX - Battle Droid/Droid-Weapons_10.wav')
UN_VEH = ('Unreal SFX - Battle Droid', 'Sci-Fi/Unreal SFX - Battle Droid/Droid-Vehicles_12.wav')
UN_TRANS = ('Unreal SFX - Battle Droid', 'Sci-Fi/Unreal SFX - Battle Droid/Droid-Transformation-07.wav')
HV = 'Impacts and Destruction/BluezoneCorp - High Voltage/'
BZ_ARC = ('BluezoneCorp - High Voltage', HV + 'Bluezone_BC0299_electricity_surge_discharge_electrical_arc_crackling_002_01.wav')
BZ_SIZ = ('BluezoneCorp - High Voltage', HV + 'Bluezone_BC0299_electricity_texture_sizzling_crackling_006.wav')
BZ_HUM = ('BluezoneCorp - High Voltage', HV + 'Bluezone_BC0299_electricity_transformer_hum_low_003.wav')
SP = 'Mechanical and Steampunk/'
BZ_FLARE = ('BluezoneCorp - Steampunk Weapon And Textures', SP + 'BluezoneCorp - Steampunk Weapon And Textures/Bluezone_BC0296_steampunk_weapon_flare_shot_explosion_003.wav')
BZ_HEAVY = ('BluezoneCorp - Steampunk Machines', SP + 'BluezoneCorp - Steampunk Machines/Bluezone_BC0305_steampunk_machine_mechanical_texture_heavy_impact_011.wav')
JSE_RICO = ('Justsoundeffects - Steampunk Gadgets', SP + 'Justsoundeffects - Steampunk Gadgets/MECHMisc_Ricochet Hits 01_JSE_SG.wav')
JSE_STEAM = ('Justsoundeffects - Steampunk Gadgets', SP + 'Justsoundeffects - Steampunk Gadgets/AIRBrst_Steam Release Short 03_JSE_SG_Mono.wav')
DD = 'Impacts and Destruction/DavidDumais - Explosion SFX Pack/'
DD_MED = ('DavidDumais - Explosion SFX Pack', DD + 'EXPLReal_Medium Realistic Explosion 15_DDUMAIS_NONE.wav')
DD_CAR = ('DavidDumais - Explosion SFX Pack', DD + 'DESTRCrsh_Designed Car Explosion With Metal Breaking And Glass Shattering  06_DDUMAIS_NONE.wav')
DD_NUKE = ('DavidDumais - Explosion SFX Pack', DD + 'EXPLDsgn_Nuclear Explosion 07_DDUMAIS_NONE.wav')
W2 = 'Impacts and Destruction/Pole Position - The Warfare 2 Library/'
PP_MINE = ('Pole Position - The Warfare 2 Library', W2 + 'Tank Mine - EXPLOSION - Mounted on Metal Beam - DISTANT - AMBEO BLD.wav')
PP_RPG = ('Pole Position - The Warfare 2 Library', W2 + 'RPG - FIRING AND IMPACT - Through Car Roof Hit Metal - XY - MKH8040.wav')
PP_HOW = ('Pole Position - The Warfare 2 Library', W2 + 'Haubits FH77 Howitzer - FIRING - Multiple Shots 2 - FRONT - MKH8060.wav')
MW = 'Impacts and Destruction/Mechanical Wave - Torturing Metal/'
MW_DROP = ('Mechanical Wave - Torturing Metal', MW + 'METLCrsh_Drop Fall Metal Rattle Scrap Debris_06_MWSFX_TM.wav')
MW_IMPT = ('Mechanical Wave - Torturing Metal', MW + 'METLImpt_Metal Impact-03_MWSFX_TM.wav')
MW_REV = ('Mechanical Wave - Torturing Metal', MW + 'METLTonl_Reversed Metal-28_MWSFX_TM.wav')
MW_CIN = ('Mechanical Wave - Cinematic Feel', 'Impacts and Destruction/Mechanical Wave - Cinematic Feel/DSGNBoom_Cinematic Hit_MWSFX_CF 05.wav')
SC = 'Impacts and Destruction/The Soundcatcher - Seismic Activities/'
SC_RAIL = ('The Soundcatcher - Seismic Activities', SC + 'Metal_Rails_Pack_Rumble_Rattle_Shake_Vibrate_Debris_Mkh8040_Seismic_Activities_03.Wav')
SC_STAIR = ('The Soundcatcher - Seismic Activities', SC + 'Staircase_Metal_Rumble_Rattling_Vibrate_Debris_D100_Seismic_Activities_03.Wav')
BZ_TRIPOD_GLASS = ('BluezoneCorp - Alien Tripod', 'Sci-Fi/BluezoneCorp - Alien Tripod/Bluezone_BC0292_alien_tripod_debris_glass_falling_003.wav')
BZ_CIN_BOOM = ('BluezoneCorp - Modern Cinematic Impact', 'Impacts and Destruction/BluezoneCorp - Modern Cinematic Impact/Bluezone_BC0294_modern_cinematic_impact_boom_003.wav')
BZ_CIN22 = ('BluezoneCorp - Modern Cinematic Impact', 'Impacts and Destruction/BluezoneCorp - Modern Cinematic Impact/Bluezone_BC0294_modern_cinematic_impact_022.wav')
B344 = 'Impacts and Destruction/344 Audio - Bass Drops & Downers Vol. %d/'
BD1F = ('344 Audio - Bass Drops & Downers Vol. 1', B344 % 1 + 'DSGNBass_Bass Drop & Downer Fast 16_344 Audio_Bass Drops & Downers.wav')
BD2F = ('344 Audio - Bass Drops & Downers Vol. 2', B344 % 2 + 'DSGNBass_Bass Drop & Downer Fast 12_344 Audio_Bass Drops & Downers Vol 2.wav')
BD3J = ('344 Audio - Bass Drops & Downers Vol. 3', B344 % 3 + 'DSGNBass_Jump Start Drop 3_344 Audio_Bass Drops and Downers Vol 3.wav')
BD3T = ('344 Audio - Bass Drops & Downers Vol. 3', B344 % 3 + 'DSGNBass_Tone Downer (Reverb)_344 Audio_Bass Drops and Downers Vol 3.wav')
BD1M = ('344 Audio - Bass Drops & Downers Vol. 1', B344 % 1 + 'DSGNBass_Bass Drop & Downer Medium 04_344 Audio_Bass Drops & Downers.wav')
PPM = 'Impacts and Destruction/Pole Position - The Metal Hit Sweeteners Library/'
PP_IRON = ('Pole Position - The Metal Hit Sweeteners Library', PPM + 'Iron - Thick - HIT - Hammer.wav')
PP_BARREL = ('Pole Position - The Metal Hit Sweeteners Library', PPM + 'Oil Barrel - HIT - Hammer - Take 2.wav')
PP_TOOLBOX = ('Pole Position - The Metal Hit Sweeteners Library', PPM + 'Toolbox - DROP.wav')
DOEX = 'Anime, Arcade and UI/Doex Studio - 90s Anime SFX Pack/'
DX_BEAM = ('Doex Studio - 90s Anime SFX Pack', DOEX + 'Laser_Beam_004.wav')
DX_PWR = ('Doex Studio - 90s Anime SFX Pack', DOEX + 'Short_PowerUp_005.wav')
DX_NOISY = ('Doex Studio - Qantum UI', 'Anime, Arcade and UI/Doex Studio - Qantum UI/UI_Noisy_Impact_09.wav')
EL_WATER = ('344 Audio - Elemental Palette Designed Vol 1', 'Anime, Arcade and UI/344 Audio - Elemental Palette Designed Vol. 1/WATRMisc_Water, Liquid Impact, Bubble, Sci Fi, Hit 04_344 Audio_Elemental Palette Designed Vol 1.wav')
DD_PWR = ('DavidDumais - Robotic Creatures Sound FX', 'Sci-Fi/DavidDumais - Robotic Creatures Sound FX/CREAMisc_Creature Power On 14_DDUMAIS_MCSFX.wav')
DD_STEP = ('DavidDumais - Robotic Creatures Sound FX', 'Sci-Fi/DavidDumais - Robotic Creatures Sound FX/CREAMisc_Heavy Mechanical Footsteps 03_DDUMAIS_MCSFX.wav')
CB_UP = ('CB Sounddesign - Activation 2', 'Sci-Fi/CB Sounddesign - Activation 2/UIMisc_Feedback 36 up_CB Sounddesign_ACTIVATION2.wav')
BZ_ALN4 = ('BluezoneCorp - Alien Interface', 'Sci-Fi/BluezoneCorp - Alien Interface/Bluezone_BC0300_alien_interface_sci_fi_transition_004.wav')
BZ_ALN8 = ('BluezoneCorp - Alien Interface', 'Sci-Fi/BluezoneCorp - Alien Interface/Bluezone_BC0300_alien_interface_sci_fi_transition_008.wav')
RS_WHOOSH = ('Rescopic Sound - Distinct Whooshes', 'Impacts and Destruction/Rescopic Sound - Distinct Whooshes/WHSH_Pure SciFi-Whoosh Fast 03_RSCPC_DW.wav')
CH_PASS = ('Chupapsound - Essential Scifi', 'Sci-Fi/Chupapsound - Essential Scifi/SPACESHIP PASS BY 9.wav')
IM_EM66 = ('InMotionAudio - Electromagnesis', 'Sci-Fi/InMotionAudio - Electromagnesis/ELECEmf_Electromagnetic66_InMotionAudio_Electromagnesis Samples Volume 1.wav')
IM_EM59 = ('InMotionAudio - Electromagnesis', 'Sci-Fi/InMotionAudio - Electromagnesis/ELECEmf_Electromagnetic59_InMotionAudio_Electromagnesis Samples Volume 1.wav')
RC = 'Racing and Vehicles/DavidDumais - ATV Arctic Cat 650 H1/'
ATV_LOOP = ('DavidDumais - ATV Arctic Cat 650 H1', RC + 'VEHAtv-Mono_Medium Steady Rpm Loop 01_DDUMAIS_ATV ARCTIC CAT 650 H1.wav')
AIR_BLAST = ('344 Audio - Air Designed', 'Anime, Arcade and UI/344 Audio - Air Designed/AEROJet_Blast Off Clean_344 Audio_Air Designed.wav')
FS_TURBO = ('Freesound CC0 (EwanPenman11 #659544)', 'Racing and Vehicles/Freesound CC0/turbo-spooling-and-blow-off_EwanPenman11_659544.mp3')
LYNX = ('Pole Position - Lynx 50 Cal Sniper Rifle', 'Weapons/Pole Position - Lynx 50 Cal Sniper Rifle/Lynx 50 - FIRING - Take 2 - 4m Left - CSS5.wav')
SVD = ('Dramatic Cat - SVD Dragunov', 'Weapons/Dramatic Cat - SVD Dragunov/GUNRif_SVD Dragunov 7.62\u00d754R DESIGNED Single Shot Core Long_DRCA_DRAG_Stereo_05.wav')
VA_SHIELD = ("Void Ace sfx/shield.mp3 (Jacob's pick; Sonniss GDC)", os.path.join(VA, 'shield.mp3'))
VA_HULL = ("Void Ace sfx/v126/hull.mp3 (Jacob's armour-block clang; Sonniss GDC)", os.path.join(VA, 'v126', 'hull.mp3'))

def rate(r): return f"asetrate={int(SR*r)},aresample={SR}"
# candidate params: ss=start s in source, dur=output len, fade=fade-out s, ch=1|2, pk=peak dBFS, af=extra ffmpeg filters,
# dir='up'/'down' auto-reverse to match spectral trend, steady=True picks the steadiest window, loop=crossfade secs
def C(s, ss=0, dur=0.3, fade=0.08, ch=1, pk=-1, af='', **k): return dict(src=s, ss=ss, dur=dur, fade=fade, ch=ch, pk=pk, af=af, **k)

SLOTS = {}
BL = dict(dur=0.30, fade=0.10, ch=1, pk=-1)
bl_rates = {1: 1.0, 2: 0.9, 3: 1.12, 4: 0.82}
for n, r in bl_rates.items():
    SLOTS[f'blast{n}'] = ('Player blaster shot, rapid-fire family (variant %d of 4)' % n, [
        C(BZ_GUN, af=rate(r) + ',bass=g=5:f=100', **BL),
        C(RS_PULSE, af=rate(r) + ',bass=g=4:f=110', **BL),
        C(BZ_CAN, af=rate(r * 1.35) + ',highpass=f=70,bass=g=4:f=120', **BL)])
fl = {1: (1.0, 0.0), 2: (1.18, 2.4), 3: (0.88, 4.8)}
for n, (r, o) in fl.items():
    SLOTS[f'flak{n}'] = ('Small crackling airburst on impact (variant %d of 3)' % n, [
        C(BZ_FLARE, af=rate(r) + ',highpass=f=150', dur=0.55, fade=0.3, pk=-2),
        C(BZ_ARC, ss=(n - 1) * 1.0, af=rate(r) + ',highpass=f=500,bass=g=3:f=200', dur=0.45, fade=0.3, pk=-3),
        C(JSE_RICO, ss=o, af=rate(r), dur=0.5, fade=0.25, pk=-2)])
SLOTS['boomclose1'] = ('Big close explosion with weight, 1', [
    C(DD_MED, dur=2.3, fade=0.5, ch=2, pk=-1), C(PP_MINE, ss=0.7, af='bass=g=4:f=90', dur=2.5, fade=0.8, ch=2, pk=-1),
    C(DD_NUKE, af=rate(1.1), dur=2.2, fade=0.9, ch=2, pk=-2)])
SLOTS['boomclose2'] = ('Big close explosion with weight, 2 (metal and glass)', [
    C(DD_CAR, dur=2.8, fade=1.0, ch=2, pk=-1), C(DD_MED, af=rate(0.85) + ',bass=g=5:f=80', dur=2.7, fade=0.9, ch=2, pk=-1),
    C(PP_RPG, ss=0.2, dur=2.3, fade=0.8, ch=2, pk=-1)])
SLOTS['boomclose3'] = ('Big close explosion with weight, 3 (deep)', [
    C(PP_MINE, ss=0.7, af=rate(0.85) + ',bass=g=6:f=70', dur=2.8, fade=1.0, ch=2, pk=-1), C(PP_HOW, af='bass=g=5:f=90', dur=2.6, fade=0.9, ch=2, pk=-1),
    C(DD_NUKE, ss=1.0, af=rate(0.85), dur=2.5, fade=1.0, ch=2, pk=-2)])
SLOTS['debris'] = ('Metal debris rattle, falling parts after a big kill', [
    C(MW_DROP, af=rate(0.75), dur=1.1, fade=0.4, ch=2, pk=-2),
    C(SC_RAIL, peakwin=True, af='highpass=f=120', dur=1.6, fade=0.7, ch=2, pk=-3),
    C(BZ_TRIPOD_GLASS, dur=1.5, fade=0.5, ch=2, pk=-3)])
SLOTS['subdrop'] = ('Sub-bass drop for heavy kills', [
    C(BD3J, af='lowpass=f=400', dur=1.8, fade=0.7, pk=-1), C(BD1F, af='lowpass=f=400', dur=1.6, fade=0.6, pk=-1), C(BD2F, af='lowpass=f=400', dur=1.6, fade=0.6, pk=-1)])
SLOTS['shieldhit'] = ('Shield taking a hit (Void Ace pick = a)', [
    C(VA_SHIELD, dur=0.45, fade=0.05, pk=-3),
    C(EL_WATER, af=rate(1.1), dur=0.7, fade=0.3, pk=-3), C(DX_NOISY, dur=0.6, fade=0.3, pk=-3)])
SLOTS['shielddown'] = ('Shield power-down / collapse', [
    C(BD3T, af='highpass=f=60', dur=1.3, fade=0.6, ch=1, pk=-2, dir='down'),
    C(DD_PWR, dur=1.4, fade=0.5, pk=-3, dir='down'), C(DX_PWR, ss=0, dur=1.3, fade=0.6, pk=-3, dir='down')])
SLOTS['shieldup'] = ('Shield recharge hum / rise, about 1 s', [
    C(DX_PWR, dur=1.1, fade=0.15, pk=-3, dir='up'), C(CB_UP, dur=0.8, fade=0.2, pk=-3, dir='up'), C(DD_PWR, dur=1.2, fade=0.15, pk=-3, dir='up')])
SLOTS['hullclang'] = ('Armour clang when the hull is hit (Void Ace pick = a)', [
    C(VA_HULL, dur=0.45, fade=0.05, pk=-2),
    C(PP_IRON, dur=0.9, fade=0.5, pk=-2), C(MW_IMPT, dur=0.9, fade=0.5, pk=-2)])
SLOTS['sweep'] = ('Sky Sweep special: rising energy beam hum + crackle, about 1.5 s', [
    C(DX_BEAM, dur=1.5, fade=0.25, ch=2, pk=-3, dir='up'), C(IM_EM66, dur=1.5, fade=0.25, ch=2, pk=-4, dir='up'), C(MW_REV, dur=1.5, fade=0.15, ch=2, pk=-3, dir='up')])
SLOTS['lance'] = ('Lance volley: heavy railgun crack, about 1 s', [
    C(LYNX, dur=1.0, fade=0.5, ch=2, pk=-1, af='bass=g=4:f=100'), C(BZ_CAN, af=rate(0.8) + ',bass=g=5:f=90', dur=1.0, fade=0.4, ch=2, pk=-1),
    C(SVD, dur=1.0, fade=0.5, ch=2, pk=-1)])
SLOTS['strikewhistle'] = ('Orbital strike: incoming whistle / descending drop, about 0.8 s', [
    C(RS_FLYBY, dur=0.8, fade=0.15, pk=-4, dir='down'), C(BZ_ALN4, dur=0.8, fade=0.15, pk=-4, dir='down'), C(RS_WHOOSH, dur=0.8, fade=0.15, pk=-4, dir='down')])
SLOTS['strikeslam'] = ('Orbital strike slam / impact, 1-2 s', [
    C(BZ_CIN_BOOM, dur=1.8, fade=0.7, ch=2, pk=-1), C(MW_CIN, dur=1.9, fade=0.8, ch=2, pk=-1), C(BZ_CIN22, dur=1.8, fade=0.7, ch=2, pk=-1)])
SLOTS['dronewhine'] = ('Short drone flyby whine', [
    C(UN_VEH, dur=1.2, fade=0.3, ch=1, pk=-5, steady=True), C(CH_PASS, dur=1.3, fade=0.4, ch=1, pk=-5, peakwin=True, af='highpass=f=400'),
    C(IM_EM59, dur=1.2, fade=0.3, ch=1, pk=-5, steady=True, af='highpass=f=300')])
SLOTS['rotor'] = ('Gunship engine / rotor hum, clean loop, 3 s', [
    C(ATV_LOOP, dur=3.0, fade=0, ch=1, pk=-8, steady=True, loop=0.4, af='lowpass=f=2500'),
    C(UN_VEH, dur=3.0, fade=0, ch=1, pk=-8, steady=True, loop=0.4, af='lowpass=f=2500'),
    C(BZ_HUM, dur=3.0, fade=0, ch=1, pk=-8, steady=True, loop=0.4, af='lowpass=f=1800')])
SLOTS['walkerstep'] = ('Heavy mech servo footstep', [
    C(DD_STEP, dur=0.9, fade=0.35, ch=2, pk=-2), C(UN_TRANS, dur=0.9, fade=0.35, pk=-3, af='bass=g=5:f=90'),
    C(BZ_HEAVY, af=rate(0.7) + ',bass=g=4:f=90', dur=0.9, fade=0.35, ch=2, pk=-2)])
SLOTS['trooperland'] = ('Metal landing thud (trooper drop)', [
    C(PP_TOOLBOX, dur=0.7, fade=0.3, pk=-2), C(PP_BARREL, af=rate(0.8), dur=0.7, fade=0.3, pk=-2), C(BZ_HEAVY, dur=0.6, fade=0.25, pk=-2)])
SLOTS['thrust'] = ('Dropship thruster burst', [
    C(AIR_BLAST, dur=1.6, fade=0.6, ch=2, pk=-3), C(JSE_STEAM, dur=1.4, fade=0.5, ch=1, pk=-3, peakwin=True, af='bass=g=4:f=120'),
    C(FS_TURBO, dur=1.4, fade=0.5, ch=2, pk=-3, peakwin=True)])

# ---------------- processing ----------------
def decode(path, ss, load, af):
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(ss), '-t', str(load), '-i', path]
    if af: cmd += ['-af', af]
    cmd += ['-f', 'f32le', '-ac', '2', '-ar', str(SR), '-']
    b = subprocess.run(cmd, capture_output=True).stdout
    return np.frombuffer(b, np.float32).reshape(-1, 2).copy()
def mono(a): return a.mean(1)
def centroid(x):
    n = 2048
    if len(x) < n: x = np.pad(x, (0, n - len(x)))
    cs = []
    w = np.hanning(n); fr = np.fft.rfftfreq(n, 1 / SR)
    for i in range(0, len(x) - n + 1, n // 2):
        m = np.abs(np.fft.rfft(x[i:i + n] * w))
        if m.sum() > 1e-6: cs.append((m * fr).sum() / m.sum())
    return np.array(cs) if cs else np.array([0.0])
def trim_lead(a, rel_db=-38):
    pk = np.abs(a).max()
    if pk < 1e-5: return a
    i = int(np.argmax(np.abs(a).max(1) > pk * 10 ** (rel_db / 20)))
    return a[max(0, i - int(.001 * SR)):]
def steady_window(a, dur):
    h = int(.05 * SR); n = len(a) // h
    if n < 4: return 0
    rms = np.array([np.sqrt((mono(a[i * h:(i + 1) * h]) ** 2).mean()) for i in range(n)]) + 1e-9
    db = 20 * np.log10(rms); w = int(dur / .05)
    best, bi = 1e9, 0
    for i in range(0, max(1, n - w)):
        seg = db[i:i + w]
        if seg.mean() < db.max() - 30: continue
        s = seg.std()
        if s < best: best, bi = s, i
    return bi * h
def peak_window(a, dur):
    h = int(.05 * SR); n = len(a) // h
    rms = np.array([np.sqrt((mono(a[i * h:(i + 1) * h]) ** 2).mean()) for i in range(n)])
    return max(0, int(np.argmax(rms)) * h - int(.15 * SR))
def process(c, outpath):
    pack, rel = c['src']
    if 'copy' in c:
        shutil.copyfile(c['copy'], outpath)
        return stats(outpath, c)
    dur = c['dur']; loop = c.get('loop', 0)
    load = 30 if (c.get('steady') or c.get('peakwin')) else dur + 2.5 + c['ss']
    ss0 = c['ss'] if not (c.get('steady') or c.get('peakwin')) else 0
    a = decode(src(rel), ss0, load if ss0 == 0 and (c.get('steady') or c.get('peakwin')) else dur + 3, c['af'])
    if c.get('steady'): a = a[steady_window(a, dur + loop):]
    elif c.get('peakwin'): a = a[peak_window(a, dur):]
    else: a = trim_lead(a)
    if c.get('dir'):
        seg = mono(a[:int(dur * SR)]); cs = centroid(seg); k = max(1, len(cs) // 3)
        rising = cs[-k:].mean() > cs[:k].mean()
        if (c['dir'] == 'up') != rising:
            a = trim_lead(a[:int((dur + 1.0) * SR)][::-1])
    n = int((dur + loop) * SR)
    a = a[:n]
    if len(a) < n: a = np.pad(a, ((0, n - len(a)), (0, 0)))
    if loop:
        L = int(dur * SR); x = int(loop * SR)
        t = np.linspace(0, np.pi / 2, x)[:, None]
        r = a[:L].copy(); r[:x] = a[:x] * np.sin(t) + a[L:L + x] * np.cos(t); a = r
    else:
        f = int(c['fade'] * SR)
        if f > 0:
            ramp = np.cos(np.linspace(0, np.pi / 2, f)) ** 2; a[-f:] *= ramp[:, None]
        fi = int(c.get('fadein', 0.0005) * SR); a[:fi] *= np.linspace(0, 1, fi)[:, None]
    out = mono(a)[:, None] if c['ch'] == 1 else a
    out = out * (10 ** (c['pk'] / 20) / max(np.abs(out).max(), 1e-9))
    raw = out.astype(np.float32).tobytes()
    cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(out.shape[1]), '-ar', str(SR), '-i', '-', '-b:a', '128k', '-ar', '44100', outpath]
    subprocess.run(cmd, input=raw, check=True)
    return stats(outpath, c)
def stats(path, c):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(c['ch']), '-ar', str(SR), '-'], capture_output=True).stdout
    x = np.frombuffer(b, np.float32).reshape(-1, c['ch']).mean(1); pk = np.abs(x).max()
    env = np.abs(x); idx = int(np.argmax(env >= 0.5 * pk))
    cs = centroid(x[:SR]) if len(x) else np.array([0])
    return dict(dur=round(len(x) / SR, 2), peak=round(float(20 * np.log10(pk + 1e-9)), 1), rms=round(float(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)), 1),
                attack_ms=round(idx / SR * 1000, 1), centroid=int(cs.mean()), kb=round(os.path.getsize(path) / 1024, 1))

if __name__ == '__main__':
    only = sys.argv[1:]
    meta = {}; srcs = {}
    for slot, (desc, cands) in SLOTS.items():
        if only and slot not in only: continue
        meta[slot] = dict(desc=desc, c=[]); srcs[slot] = []
        for k, c in zip('abc', cands):
            p = os.path.join(AUD, f'{slot}_{k}.mp3')
            st = process(c, p)
            pack, rel = c['src']
            fn = os.path.basename(rel)
            srcs[slot].append(dict(cand=k, pack=pack, file=fn, **({'note': 'Jacob\'s Void Ace pick, level-matched only'} if rel.startswith(VA) else {})))
            meta[slot]['c'].append(dict(k=k, pack=pack, file=fn, **st))
            print(slot, k, st, flush=True)
    outj = os.path.join(os.path.dirname(__file__), 'meta.partial.json' if only else 'meta.json')
    json.dump(dict(meta=meta, sources=srcs), open(outj, 'w'), indent=1)
