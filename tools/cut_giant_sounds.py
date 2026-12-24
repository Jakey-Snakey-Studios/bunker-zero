# Cuts the giants' sounds (0.13.1) from the studio library, three candidates a slot, and lists them on tools/audition/. rate < 1 plays slower and deeper.
import subprocess, json, re, os, shutil, numpy as np
A = 'C:/Users/jayda/Downloads/Game Assets/Audio/'; C = A + 'Creatures and Kids/344 Audio - Dinosaurs Vol. '; D = A + 'Sci-Fi/DavidDumais - Robotic Creatures Sound FX/'; Z = A + 'Zombies/Freesound CC0/'; M = A + 'Impacts and Destruction/'; U = A + 'Sci-Fi/Unreal SFX - Battle Droid/'; T = A + 'Sci-Fi/BluezoneCorp - Alien Tripod/'
TREX = C + '1/ANMLRept_T Rex_344 Audio_Dinosaurs.wav'; HERB = C + '2/ANMLRept_Large Herbivore Roar 01_344 Audio_Dinosaurs Vol 2.wav'; RAP = C + '1/ANMLRept_Raptor Flair_344 Audio_Dinosaurs.wav'; STEP = D + 'CREAMisc_Heavy Mechanical Footsteps 03_DDUMAIS_MCSFX.wav'
# slot: what it is, then (file, start s, length s in the source, rate, reversed)
S = {
 'mroar': ('Giant monster roar: arriving, and when it turns furious', [(TREX, 0.1, 4.6, .82, 0), (HERB, 5.6, 5.6, .85, 0), (RAP, 0, 1.75, .48, 0)]),
 'mpain': ('Giant monster hurt: an attack broken, an arm or the face lost', [(HERB, 0, 3.3, 1.0, 0), (RAP, 0, 1.75, .62, 0), (D + 'CREAMisc_Creature 05 Long Growl 31_DDUMAIS_MCSFX.wav', 0, 1.7, .55, 0)]),
 'mdeath': ('Giant monster dying: the long fall', [(Z + 'death_396046_dying-monster.mp3', 0.1, 5.4, .8, 0), (Z + 'death_169058_slow-zombie-death.mp3', 0, 1.3, .42, 0), (Z + 'death_534602_zombiedeath.mp3', 0.2, 2.8, .6, 0)]),
 'mstep': ('Mega Mech footstep', [(STEP, 0, 1.5, .72, 0), (STEP, 5.72, 1.4, .72, 0), (M + 'Mechanical Wave - Torturing Metal/METLImpt_Metal Impact-03_MWSFX_TM.wav', 0.05, 1.0, .55, 0)]),
 'mservo': ('Mega Mech joints: waist, arms and legs moving', [(U + 'Droid-Transformation-07.wav', 0.2, 1.5, .7, 0), (T + 'Bluezone_BC0292_alien_tripod_pneumatic_chemical_weapon_black_smoke_001.wav', 0, 1.6, .8, 0), (M + 'Mechanical Wave - Torturing Metal/METLFric_Screeching Metal Rub-11_MWSFX_TM.wav', 0.35, 1.3, .55, 0)]),
 'mdown': ('Mega Mech losing power as it dies', [(D + 'CREAMisc_Creature Power On 14_DDUMAIS_MCSFX.wav', 0, 1.75, .5, 1), (U + 'Droid-Vehicles_12.wav', 9.4, 2.9, .7, 0), (U + 'Droid-Transformation-07.wav', 0, 2.0, .5, 1)]),
 'mfall': ('A giant hitting the ground', [(T + 'Bluezone_BC0292_alien_tripod_debris_rock_collapse_earthquake_rumble_large_005.wav', 0.25, 4.2, .9, 0), (M + 'Mechanical Wave - Cinematic Feel/DSGNBoom_Cinematic Hit_MWSFX_CF 05.wav', 0, 4, .85, 0), (M + 'Pole Position - The Warfare 2 Library/Tank Mine - EXPLOSION - Mounted on Metal Beam - DISTANT - AMBEO BLD.wav', 0, 5, .85, 0)]),
}
SR = 44100
def load(f, a, n, ch=1):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a), '-t', str(n), '-i', f, '-ac', str(ch), '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout, np.int16).astype(float) / 32768
rows = []
for slot, (desc, cs) in S.items():
    row = {'slot': slot, 'default': slot, 'desc': desc, 'c': []}
    for k, (f, a, n, rate, rev) in zip('abc', cs):
        x = load(f, a, n); assert len(x) > 1000, f
        if rev: x = x[::-1]
        x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
        if not rev:  # start on the sound itself
            on = np.argmax(np.abs(x) > np.abs(x).max() * .06); x = x[max(0, on - 200):]
        x = x[:int(SR * 6)]; i, o = int(SR * .004), int(min(len(x) * .3, SR * .6)); x[:i] *= np.linspace(0, 1, i); x[-o:] *= np.linspace(1, 0, o) ** 1.5
        # same loudness for every candidate (loudest 0.4 s at -13 dB), soft limit at -1 dB
        w = min(int(SR * .4), len(x) - 1); q = np.cumsum(x * x); e = ((q[w:] - q[:-w]).max() / w) ** .5; x = np.tanh(x * 10 ** (-13 / 20) / e / .89) * .89
        out = f'sfx/audition/{slot}_{k}.mp3'; subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '112k', out], input=(x * 32767).astype(np.int16).tobytes(), check=True)
        sp = np.abs(np.fft.rfft(x)); fr = np.fft.rfftfreq(len(x), 1 / SR)
        row['c'].append({'k': k, 'pack': f.split('/')[-2], 'file': f.split('/')[-1], 'dur': round(len(x) / SR, 2), 'peak': round(20 * np.log10(np.abs(x).max()), 1), 'rms': round(20 * np.log10((x * x).mean() ** .5), 1), 'attack_ms': round(int(np.argmax(np.abs(x))) / SR * 1000, 1), 'centroid': int((sp * fr).sum() / sp.sum()), 'kb': round(os.path.getsize(out) / 1024, 1)})
    shutil.copy(f'sfx/audition/{slot}_a.mp3', f'sfx/{slot}.mp3'); rows.append(row); print(slot, [(c['dur'], c['rms'], c['centroid'], c['kb']) for c in row['c']])
p = 'tools/audition/index.html'; s = open(p, encoding='utf8', newline='').read(); m = re.search(r'DATA\s*=\s*', s); d, end = json.JSONDecoder().raw_decode(s, m.end()); d = rows + [x for x in d if x['slot'] not in S]
open(p, 'w', encoding='utf8', newline='').write(s[:m.end()] + json.dumps(d) + s[end:]); print(len(d), 'slots on the page')
