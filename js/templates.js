// Giochi predefiniti integrati. L'admin può caricarli nel database e modificarli dal pannello admin:
// da quel momento l'app usa i modelli salvati nel database.

export const COLORS = { green: 'Verde', red: 'Rosso', gold: 'Oro', blue: 'Blu', purple: 'Viola', grey: 'Grigio' };

export const DEFAULT_TEMPLATES = [
  {
    id: 'sette-e-mezzo',
    name: 'Sette e mezzo',
    rotation: 'manuale',
    defs: [
      { key: 'puntata', label: 'Puntata base (€)', def: 1 },
      { key: 'puntataMax', label: 'Puntata massima (€)', def: 5 },
    ],
    actions: [
      { id: 'vinto', label: 'Ho vinto', color: 'green', who: 'all', input: 'puntata', inputMax: 'puntataMax', once: true, group: 'esito',
        steps: [{ kind: 'from_dealer', amount: 'input' }] },
      { id: 'perso', label: 'Ho perso', color: 'red', who: 'all', input: 'puntata', inputMax: 'puntataMax', once: true, group: 'esito',
        steps: [{ kind: 'to_dealer', amount: 'input' }] },
      { id: 'reale', label: '7½ reale', color: 'gold', who: 'all', input: 'puntata', inputMax: 'puntataMax', once: true, group: 'esito',
        steps: [{ kind: 'from_dealer', amount: 'input*2' }, { kind: 'become_dealer' }] },
      { id: 'mano', label: 'Nuova mano', color: 'blue', who: 'dealer', steps: [{ kind: 'new_hand' }] },
    ],
    rules: `Mazzo da 40 carte. Dall'asso al sette le carte valgono il loro numero, le figure mezzo punto. Il re di denari (la «matta») vale quanto conviene a chi lo ha.

Ogni giocatore punta contro il cartaro, che fa da banco. Riceve una carta coperta e può chiederne altre per avvicinarsi a 7½ senza superarlo: chi lo supera «sballa» e perde subito la puntata. Quando tutti hanno finito, il cartaro gioca la sua mano: paga chi ha fatto più di lui e incassa da chi ha fatto uguale o meno.

Sette e mezzo reale (7½ con due carte, un sette e una figura): il banco paga il doppio e il giocatore diventa il nuovo cartaro.

Nell'app: a fine mano ognuno preme «Ho vinto», «Ho perso» o «7½ reale» e indica la propria puntata; i soldi passano direttamente tra giocatore e cartaro. Il cartaro preme «Nuova mano».`,
  },
  {
    id: 'bestia',
    name: 'Bestia',
    rotation: 'mano',
    defs: [
      { key: 'invito', label: 'Invito a testa (€)', def: 1 },
      { key: 'limiteBestia', label: 'Tetto della bestia (€, 0 = nessuno)', def: 0 },
    ],
    actions: [
      { id: 'invito', label: 'Invito di tutti', color: 'blue', who: 'dealer', once: true,
        steps: [{ kind: 'ante_all', amount: 'invito', base: true }] },
      { id: 'presa', label: 'Presa (⅓ piatto)', color: 'green', who: 'all',
        steps: [{ kind: 'from_pot', amount: 'base/3' }] },
      { id: 'bestia', label: 'In bestia', color: 'red', who: 'all', once: true,
        steps: [{ kind: 'to_pot', amount: 'limiteBestia > 0 ? min(basePrec, limiteBestia) : basePrec', base: true }] },
      { id: 'mano', label: 'Nuova mano', color: 'grey', who: 'dealer', steps: [{ kind: 'new_hand' }] },
    ],
    rules: `Variante più diffusa: mazzo da 40 carte, da 3 a 7 giocatori.

A ogni mano tutti mettono l'invito nel piatto e ricevono tre carte; una carta scoperta indica la briscola. Ognuno decide se giocare o passare. Si giocano tre prese e ogni presa vale un terzo del piatto di inizio mano.

Chi gioca e non fa nessuna presa «va in bestia»: paga una somma pari al piatto, che resta sul tavolo per la mano successiva. Quello che avanza nel piatto passa comunque alla mano dopo.

Nell'app: durante la mano chi fa una presa preme «Presa» (una volta per ogni presa). A fine mano il cartaro preme «Nuova mano» e il mazzo passa al successivo. Nella mano nuova, chi è andato in bestia preme «In bestia» e il cartaro preme «Invito di tutti», in qualsiasi ordine: la bestia vale sempre la base della mano appena chiusa e finisce nel piatto della mano nuova.`,
  },
  {
    id: 'libero',
    name: 'Gioco libero',
    rotation: 'manuale',
    defs: [{ key: 'puntata', label: 'Puntata base (€)', def: 1 }],
    actions: [
      { id: 'invito', label: 'Invito di tutti', color: 'blue', who: 'dealer', once: true,
        steps: [{ kind: 'ante_all', amount: 'puntata', base: true }] },
      { id: 'punto', label: 'Punto', color: 'gold', who: 'all', input: 'puntata',
        steps: [{ kind: 'to_pot', amount: 'input' }] },
      { id: 'piatto', label: 'Prendo il piatto', color: 'green', who: 'all',
        steps: [{ kind: 'from_pot', amount: 'piatto' }] },
      { id: 'meta', label: 'Metà piatto', color: 'purple', who: 'all',
        steps: [{ kind: 'from_pot', amount: 'piatto/2' }] },
      { id: 'mano', label: 'Nuova mano', color: 'grey', who: 'dealer', steps: [{ kind: 'new_hand' }] },
    ],
    rules: `Un tavolo generico con piatto comune: ognuno punta quello che vuole, chi vince prende il piatto (o metà, in caso di pareggio).

Puoi cambiare parametri e pulsanti da «Personalizza parametri e pulsanti».`,
  },
];

DEFAULT_TEMPLATES.push({
  id: 'vite',
  name: 'Gioco a vite',
  rotation: 'mano',
  lives: 3,
  defs: [
    { key: 'posta', label: 'Posta di inizio partita (€)', def: 1 },
    { key: 'valoreVita', label: 'Valore di una vita (€)', def: 0.5 },
  ],
  actions: [
    { id: 'posta', label: 'Posta di tutti', color: 'blue', who: 'dealer', once: true,
      steps: [{ kind: 'ante_all', amount: 'posta', base: true }, { kind: 'reset_lives' }] },
    { id: 'vita', label: 'Pago una vita', color: 'red', who: 'all', once: true, cond: 'vite > 0',
      steps: [{ kind: 'to_pot', amount: 'valoreVita' }, { kind: 'lose_life' }] },
    { id: 'rientro', label: 'Rientro', color: 'purple', who: 'all', cond: 'vite == 0',
      steps: [{ kind: 'to_pot', amount: 'posta' }, { kind: 'add_life' }] },
    { id: 'vinco', label: 'Vinco il piatto', color: 'gold', who: 'all', cond: 'vite > 0',
      steps: [{ kind: 'from_pot', amount: 'piatto' }] },
    { id: 'mano', label: 'Nuova mano', color: 'grey', who: 'dealer', steps: [{ kind: 'new_hand' }] },
  ],
  rules: `Per i giochi «a vite» (come il Cucù): ogni giocatore parte con un certo numero di vite.

A inizio partita il cartaro preme «Posta di tutti»: ognuno mette la posta nel piatto e tutti tornano alle vite iniziali.

Chi perde una mano preme «Pago una vita»: mette nel piatto il valore di una vita e ne perde una. Chi resta senza vite è fuori; se le regole del tavolo lo permettono, può rientrare con «Rientro», pagando di nuovo la posta e tornando in gioco con una vita.

L'ultimo che ha ancora vite prende tutto con «Vinco il piatto». Poi si ricomincia con «Posta di tutti».

Puoi cambiare numero di vite, posta e valore della vita nelle impostazioni del gioco.`,
});

export const BLANK_TEMPLATE = {
  id: '__blank',
  name: 'Nuovo gioco',
  rotation: 'manuale',
  defs: [{ key: 'puntata', label: 'Puntata (€)', def: 1 }],
  actions: [{ id: 'a1', label: 'Punto', color: 'gold', who: 'all', input: 'puntata', steps: [{ kind: 'to_pot', amount: 'input' }] }],
  rules: '',
};
