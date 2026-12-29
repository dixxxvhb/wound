import type { FighterId } from './moves';
import type { RoomId } from './stage';

/** What each fighter says about itself, how it plays, and how its climb ends. */
export const WORDS: Record<FighterId, { about: string; dare: string; tip: string; end: string; /** the half-gauge special */ half: string; moves: [string, string][] }> = {
  vane: {
    about: "The clock's keeper. Patient, long reach, hits like a door.", dare: 'Nobody touches the clock but me.', tip: 'Vane has the longest reach. Stand back and let them walk into it.',
    end: 'He sets the heart back in its place. The clock strikes one, and the whole city breathes out. Then he winds it, the same as every night.',
    half: 'Geyser, dodge the mark',
    moves: [['Three cuts', 'weapon ×3'], ['Lunge', 'forward + weapon'], ['Rising cut, launches', 'back + weapon'], ['Low cut', 'down + weapon'], ['Front kick', 'kick'], ['Side kick', 'forward + kick'], ['Spinning back kick', 'back + kick'], ['Sweep', 'down + kick']],
  },
  juno: {
    about: 'The thief. Kicks in chains and throws the wheel.', dare: "It's my heart now. Come and take it.", tip: 'After Juno throws the wheel she fights bare until it swings home.',
    end: 'She puts the heart back herself. She only took it to see if anyone would notice. Everybody did.',
    half: 'Wheel stays and saws',
    moves: [['Three wheel cuts', 'weapon ×3'], ['Throw the wheel', 'forward + weapon'], ['Rising wheel, launches', 'back + weapon'], ['Low cut', 'down + weapon'], ['Three-kick chain', 'kick ×3'], ['Flying side kick', 'forward + kick'], ['Axe kick, beats a crouch', 'back + kick'], ['Sweep', 'down + kick']],
  },
  sol: {
    about: 'Keeps the furnaces lit. Never stands still, half the time upside down.', dare: 'You want upstairs? Keep up with the pistons first.', tip: "Sol's blades are on his shins. They spring out when he kicks.",
    end: 'With the clock running, the pistons find their beat again. Down in the works, nobody sleeps until morning.',
    half: 'Cyclone',
    moves: [['Three spinning kicks', 'weapon ×3'], ['Cartwheel, beats a crouch', 'forward + weapon'], ['Handstand kick, launches', 'back + weapon'], ['Low heel', 'down + weapon'], ['Two-kick chain', 'kick ×2'], ['Flying kick', 'forward + kick'], ['Backflip kick, launches', 'back + kick'], ['Spinning sweep', 'down + kick']],
  },
  odile: {
    about: 'A hired hunter. One bolt, then she has to earn the next.', dare: 'I was paid to stop a thief. You are close enough.', tip: 'The clock on the crossbow is the reload. Kick while it winds.',
    end: 'The job is done and nobody is left to pay her. She takes the minute hand instead.',
    half: 'Three bolts',
    moves: [['Shoot', 'weapon'], ['Shoot low', 'down + weapon'], ['Leap back and shoot', 'back + weapon'], ['Bayonet lunge', 'forward + weapon'], ['Three-kick chain', 'kick ×3'], ['Long side kick', 'forward + kick'], ['Spinning heel', 'back + kick'], ['Low boot', 'down + kick']],
  },
  wren: {
    about: 'Never caught in the rain. The parasol is also a shotgun.', dare: 'Mind the drip. And the trigger.', tip: "Wren's open parasol stops anything from the front and sends shots back. Get behind it, or wait.",
    end: 'She closes the parasol and listens to it tick. Then she walks out into the rain without opening it.',
    half: 'Parasol charge',
    moves: [['Two strikes, then open', 'weapon ×3'], ['Shotgun', 'forward + weapon'], ['Open up, stops hits and shots', 'back + weapon'], ['Low hook', 'down + weapon'], ['Shot from the air', 'weapon in a jump'], ['Float', 'hold up in a jump'], ['Kick, then palm', 'kick ×2'], ['Side kick', 'forward + kick'], ['High kick, launches', 'back + kick'], ['Low boot', 'down + kick']],
  },
  twelve: {
    about: "The clock's own guard. Built to stop anyone, never told to quit.", dare: 'It has never let anyone past. It does not talk.', tip: "Slow, but small hits can't stop Twelve's swing.",
    end: 'Nobody is left to guard against. Twelve sits down for the first time in a hundred years and listens to it tick.',
    half: 'Throw, beats a block',
    moves: [['Two big swings', 'weapon ×2'], ['Slam, shakes the floor', 'forward + weapon'], ['Rising swing, launches', 'back + weapon'], ['Low swing', 'down + weapon'], ['Stamp, jump over it', 'kick'], ['Charge', 'forward + kick'], ['Shove', 'back + kick'], ['Low boot', 'down + kick']],
  },
};
export const BOSS_TIP = "Jump when it stamps. Heavy hits, forward or back, stop its swing. Small ones don't.";

/** Five floors, one fighter on each, Twelve at the top. */
export const FLOORS: { room: RoomId; name: string }[] = [{ room: 'works', name: 'The works' }, { room: 'roofs', name: 'The rooftops' }, { room: 'rain', name: 'The rain' }, { room: 'tower', name: 'The clock room' }, { room: 'heart', name: 'The heart' }];
export function ladder(me: FighterId): FighterId[] { const l = (['sol', 'odile', 'wren', 'juno', 'vane'] as FighterId[]).filter(i => i !== me); return me === 'twelve' ? l : [...l.slice(0, 4), 'twelve']; }
/** Each floor is a little harder than the last. */
export const climbSkill = (level: number, floor: number) => level * 0.8 + [0, 0.15, 0.3, 0.42, 0.1][floor];
