#!/usr/bin/env python3
"""RF Portable Lab · Import e grafici per Touchstone .s1p/.s2p.

Supporta i formati standard Touchstone v1 RI, MA e DB (1 o 2 porte),
con dati serializzati in ordine S11, S21, S12, S22 per .s2p.
Dipendenze: numpy, matplotlib.
Uso: python plot_touchstone.py datasets/filtro_demo_SIMULATO.s2p --save grafico.png
"""
from __future__ import annotations

import argparse
from pathlib import Path
import numpy as np
import matplotlib.pyplot as plt


def load_touchstone(filename: str):
    path = Path(filename)
    ports = int(path.suffix.lower().replace('.s', '').replace('p', ''))
    if ports not in (1, 2):
        raise ValueError('Sono supportati solo file .s1p e .s2p')
    unit, fmt, z0 = 'GHZ', 'MA', 50.0  # default Touchstone v1
    tokens: list[float] = []
    for raw in path.read_text(encoding='utf-8-sig').splitlines():
        line = raw.split('!')[0].strip()
        if not line:
            continue
        if line.startswith('['):
            raise ValueError('Touchstone v2: usare un convertitore dedicato prima di questa analisi')
        if line.startswith('#'):
            parts = line[1:].upper().split()
            if len(parts) < 3 or parts[1] != 'S':
                raise ValueError('Intestazione Touchstone non supportata')
            unit, fmt = parts[0], parts[2]
            if 'R' in parts:
                z0 = float(parts[parts.index('R') + 1])
            continue
        tokens.extend(float(x) for x in line.split())
    step = 1 + 2 * ports * ports
    if not tokens or len(tokens) % step:
        raise ValueError(f'Numero di valori incompleto; attesi {step} per campione')
    data = np.asarray(tokens, dtype=float).reshape(-1, step)
    unit_scale = {'HZ': 1, 'KHZ': 1e3, 'MHZ': 1e6, 'GHZ': 1e9}
    if unit not in unit_scale or fmt not in ('RI', 'MA', 'DB'):
        raise ValueError('Unità o formato non supportati')
    frequency = data[:, 0] * unit_scale[unit]
    if np.any(np.diff(frequency) <= 0):
        raise ValueError('La frequenza deve essere strettamente crescente')
    a, b = data[:, 1::2], data[:, 2::2]
    if fmt == 'RI':
        complex_values = a + 1j * b
    elif fmt == 'MA':
        complex_values = a * np.exp(1j * np.deg2rad(b))
    else:
        complex_values = 10 ** (a / 20) * np.exp(1j * np.deg2rad(b))
    if ports == 1:
        s = complex_values.reshape(-1, 1, 1)
    else:
        # Touchstone a due porte: S11, S21, S12, S22 (per ciascuna frequenza).
        s = np.empty((len(frequency), 2, 2), dtype=complex)
        s[:, 0, 0] = complex_values[:, 0]
        s[:, 1, 0] = complex_values[:, 1]
        s[:, 0, 1] = complex_values[:, 2]
        s[:, 1, 1] = complex_values[:, 3]
    return frequency, s, z0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('filename', help='File .s1p oppure .s2p')
    parser.add_argument('--save', help='Percorso del PNG di output (invece di aprire grafico)')
    args = parser.parse_args()
    frequency, s, z0 = load_touchstone(args.filename)
    ghz = frequency / 1e9
    fig, axes = plt.subplots(2, 1, figsize=(9, 7), sharex=True, constrained_layout=True)
    pairs = [('S11', s[:, 0, 0])]
    if s.shape[1] == 2:
        pairs.append(('S21', s[:, 1, 0]))
    for label, curve in pairs:
        db = 20 * np.log10(np.maximum(np.abs(curve), 1e-12))
        phase = np.unwrap(np.angle(curve))
        axes[0].plot(ghz, db, label=label)
        axes[1].plot(ghz, np.rad2deg(phase), label=label)
        if label == 'S21' and len(frequency) > 2:
            delay_s = -np.gradient(phase, 2 * np.pi * frequency)
            print('Ritardo di gruppo mediano S21: {:.3f} ns'.format(np.median(delay_s) * 1e9))
    axes[0].set_ylabel('Modulo (dB)')
    axes[1].set_ylabel('Fase unwrap (gradi)')
    axes[1].set_xlabel('Frequenza (GHz)')
    for axis in axes:
        axis.grid(True, alpha=.25)
        axis.legend(loc='best')
    fig.suptitle(f'{Path(args.filename).name} · Z0={z0:g} Ω')
    if args.save:
        fig.savefig(args.save, dpi=180)
        print(f'Grafico salvato in {args.save}')
    else:
        plt.show()


if __name__ == '__main__':
    main()
