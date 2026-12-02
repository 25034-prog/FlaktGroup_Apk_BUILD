let compteur = 0;

export class CoffeeLoader {
  constructor(options = {}) {
    this.options = {
      message: 'Préparation de votre café...',
      readyMessage: 'Votre café est prêt !',
      buttonText: 'Déguster ☕',
      coffeeColor: '#6f4e37',
      machineColor: '#8b1e1e',
      ...options,
    };
    this.id = 'litha-' + ++compteur;
    this._injecterStyle();
    this._construire();
  }

  _injecterStyle() {
    if (document.getElementById('litha-style')) return;
    const s = document.createElement('style');
    s.id = 'litha-style';
    s.textContent = `
      .litha-filet { animation: litha-couler .4s linear infinite; }
      @keyframes litha-couler { to { stroke-dashoffset: -16; } }
      .litha-popup { border: none; border-radius: 16px; padding: 24px; text-align: center; }
      .litha-popup::backdrop { background: rgba(0,0,0,.6); }
      @media (prefers-reduced-motion: reduce) { .litha-filet { animation: none; } }
    `;
    document.head.appendChild(s);
  }

  _construire() {
    const d = document.createElement('dialog');
    d.className = 'litha-popup';
    d.setAttribute('aria-labelledby', this.id + '-titre');
    d.innerHTML = `
      <h2 id="${this.id}-titre"></h2>
      <svg width="200" height="280" viewBox="0 0 200 280" aria-hidden="true">
        <defs><clipPath id="${this.id}-verre"><path d="M20 20 H100 L90 150 H30 Z"/></clipPath></defs>
        <rect class="machine" x="30" y="10" width="140" height="95" rx="10"/>
        <text x="100" y="62" text-anchor="middle" fill="#fff" font-size="16" font-family="sans-serif">LITHA</text>
        <rect x="90" y="105" width="20" height="15" fill="#444"/>
        <line class="litha-filet filet" x1="100" y1="120" x2="100" y2="270" stroke-width="6" stroke-dasharray="10 6" style="display:none"/>
        <g transform="translate(40,120)">
          <rect class="cafe" x="0" y="150" width="120" height="130" clip-path="url(#${this.id}-verre)"/>
          <path d="M20 20 H100 L90 150 H30 Z" fill="none" stroke="#333" stroke-width="4"/>
        </g>
      </svg>
      <p class="pourcent" role="status"></p>
      <button type="button" class="fermer" hidden></button>
    `;
    document.body.appendChild(d);

    this.dialog = d;
    this.titre = d.querySelector('h2');
    this.cafe = d.querySelector('.cafe');
    this.filet = d.querySelector('.filet');
    this.pourcent = d.querySelector('.pourcent');
    this.bouton = d.querySelector('.fermer');

    d.querySelector('.machine').setAttribute('fill', this.options.machineColor);
    this.cafe.setAttribute('fill', this.options.coffeeColor);
    this.filet.setAttribute('stroke', this.options.coffeeColor);
    this.bouton.textContent = this.options.buttonText;
    this.bouton.addEventListener('click', () => this.hide());
  }

  show() {
    this.titre.textContent = this.options.message;
    this.bouton.hidden = true;
    this.setProgress(0);
    if (!this.dialog.open) this.dialog.showModal();
  }

  setProgress(valeur) {
    const v = Math.max(0, Math.min(100, Math.round(valeur)));
    this.cafe.setAttribute('y', 150 - (130 * v) / 100);
    this.filet.style.display = v > 0 && v < 100 ? 'block' : 'none';
    this.pourcent.textContent = v + ' %';
    if (v >= 100) {
      this.titre.textContent = this.options.readyMessage;
      this.bouton.hidden = false;
    }
  }

  complete() {
    this.setProgress(100);
  }

  hide() {
    this.dialog.close();
  }
}