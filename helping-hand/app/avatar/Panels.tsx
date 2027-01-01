'use client';
import { useFeedback } from '@/components/Feedback';
import Dropdown from '@/components/Dropdown';
import { useState } from 'react';
import { FiCheck, FiSearch, FiTrash2, FiRotateCcw, FiBookmark } from 'react-icons/fi';
import Avatar, { type AvatarConfig } from '@/components/Avatar';
import { BODY_STYLE_LIST } from '@/components/AvatarAnatomy';
import { FULL_OUTFIT_LIST, FULL_OUTFITS } from '@/components/AvatarOutfits';
import { dial, bodyControls, faceControls, poses, type Dial } from '@/lib/avatarConfig';
import { normalize, type Studio } from './useStudio';
import * as C from './catalog';
import type { CameraFocusMode } from '@/components/AvatarScene';

type Field = keyof AvatarConfig;
type Option = { id: string; label: string; group?: string };
export type Category =
  | 'Presets'
  | 'Body'
  | 'Face'
  | 'Hair'
  | 'Clothing'
  | 'Shoes'
  | 'Accessories'
  | 'Aura'
  | 'Emotes';
const groups: Record<Category, Field[]> = {
  Presets: [],
  Body: ['bodyStyle', 'skin'],
  Face: [
    'headShape',
    'chinStyle',
    'noseStyle',
    'eyebrowStyle',
    'eyeStyle',
    'eyesColor',
    'lipColor',
    'faceDetail',
    'expression',
    'eyeliner',
    'blushEnabled',
  ],
  Hair: ['hairStyle', 'hairColor', 'hairHighlight'],
  Clothing: ['clothingStyle', 'outfitColor', 'pantsStyle', 'pantsColor', 'fullOutfit'],
  Shoes: ['shoeStyle'],
  Accessories: ['accessory', 'backGear', 'extraAccessory', 'handAccessory', 'bagAccessory'],
  Aura: ['tone', 'auraEffect'],
  Emotes: ['defaultPose'],
};
const previews = [
  'bodyStyle',
  'headShape',
  'expression',
  'hairStyle',
  'clothingStyle',
  'pantsStyle',
  'fullOutfit',
  'shoeStyle',
  'accessory',
  'defaultPose',
];
export function Panels({
  studio: s,
  category: tab,
  focus,
  play,
}: {
  studio: Studio;
  category: Category;
  focus: (mode: CameraFocusMode) => void;
  play: (id: string) => void;
}) {
  const { avatar: a, edit } = s;
  const { confirmAction } = useFeedback();
  const [section, setSection] = useState(0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [preset, setPreset] = useState(-1);
  function sections(names: string[], views?: CameraFocusMode[]) {
    return (
      <div className="av-tabs">
        {names.map((name, i) => (
          <button
            key={name}
            aria-pressed={section === i}
            onClick={() => {
              setSection(i);
              setFilter('All');
              setQuery('');
              if (views) focus(views[i]);
            }}
          >
            {name}
          </button>
        ))}
      </div>
    );
  }
  async function reset() {
    if (s.dirty && !(await confirmAction('Reset ' + tab.toLowerCase(), 'Restore your last saved settings for this section?'))) return;
    if (tab === 'Presets') {
      setPreset(-1);
      edit(s.saved);
      return;
    }
    const patch: Partial<AvatarConfig> = Object.fromEntries(groups[tab].map((k) => [k, s.saved[k]]));
    if (tab === 'Body' || tab === 'Face') {
      patch.sculpt = { ...a.sculpt };
      for (const k of Object.keys(tab === 'Body' ? bodyControls : faceControls) as Dial[])
        patch.sculpt[k] = dial(s.saved.sculpt, k);
    }
    edit(patch);
    if (tab === 'Emotes') play('Idle');
  }
  function choose(key: Field, id: string) {
    if (key === 'defaultPose') {
      play(id);
      return;
    }
    if (key === 'fullOutfit') {
      const outfit = FULL_OUTFITS[id];
      edit(
        outfit
          ? {
              fullOutfit: id,
              clothingStyle: outfit.top,
              pantsStyle: outfit.bottom,
              outfitColor: outfit.defaultTopColor,
              pantsColor: outfit.defaultBottomColor,
              shoeStyle: outfit.defaultShoe,
            }
          : { fullOutfit: 'none' },
      );
    } else
      edit({
        [key]: id,
        ...(key === 'clothingStyle' || key === 'pantsStyle' ? { fullOutfit: 'none' } : {}),
      });
  }
  function options(key: Field, items: readonly Option[], title?: string) {
    const hasPreview = previews.includes(key);
    const filters = Array.from(new Set(items.map((item) => item.group).filter(group => group !== undefined)));
    const list = items.filter(
      (item) =>
        (filter === 'All' || !filters.length || item.group === filter) &&
        (!hasPreview || item.label.toLowerCase().includes(query.toLowerCase())),
    );
    return (
      <>
        {title && <h3>{title}</h3>}
        {items.length > 15 && (
          <div className="av-search">
            <FiSearch />
            <input
              type="search"
              aria-label={'Search ' + tab}
              placeholder={'Search ' + tab.toLowerCase()}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {!!filters.length && (
              <Dropdown label="Filter collection" value={filter} options={['All', ...filters]} onChange={setFilter} />
            )}
          </div>
        )}
        <div className={'av-cards ' + (hasPreview ? '' : 'av-chips')} data-type={key}>
          {list.map(({ id, label }) => (
            <button key={id} aria-pressed={a[key] === id} onClick={() => choose(key, id)}>
              {hasPreview && id !== 'none' && (
                <i
                  style={{
                    backgroundImage: 'url("/avatar-v4/' + key + '-' + id.replaceAll(' ', '-') + '.webp")',
                  }}
                />
              )}
              <span>{label}</span>
              {a[key] === id && hasPreview && (
                <b>
                  <FiCheck />
                </b>
              )}
            </button>
          ))}
        </div>
        {!list.length && <p>No matches. Try another search.</p>}
      </>
    );
  }
  function palette(key: Field, colors: { color: string; label: string }[], label: string) {
    const value = String(a[key]);
    const hex = /^#[0-9a-f]{6}$/i.test(value);
    return (
      <>
        <h3>
          {label}
          <small>{colors.find((c) => c.color === value)?.label || value}</small>
        </h3>
        <div className="av-swatches">
          {colors.map(({ color, label }) => (
            <button
              key={color}
              title={label}
              aria-label={label}
              aria-pressed={value === color}
              onClick={() => edit({ [key]: color })}
            >
              <i
                style={{
                  background: color.startsWith('#')
                    ? color
                    : 'linear-gradient(135deg,#fff 45%,#e55369 46% 54%,#fff 55%)',
                }}
              />
            </button>
          ))}
          <label title="Custom color" className="av-custom">
            <input
              aria-label={'Custom ' + label}
              type="color"
              value={hex ? value : '#008897'}
              onChange={(e) => edit({ [key]: e.target.value }, key)}
            />
          </label>
        </div>
      </>
    );
  }
  function adjust(fields: typeof bodyControls | typeof faceControls) {
    return (
      <details className="av-advanced">
        <summary>Fine adjustments</summary>
        {(Object.keys(fields) as Dial[]).map((k) => (
          <label key={k}>
            {{ ...bodyControls, ...faceControls }[k]}
            <input
              type="range"
              min={-100}
              max={100}
              value={Math.round(100 * dial(a.sculpt, k))}
              onChange={(e) => edit({ sculpt: { ...a.sculpt, [k]: +e.target.value / 100 } }, k)}
            />
            <output>{Math.round(100 * dial(a.sculpt, k))}</output>
          </label>
        ))}
      </details>
    );
  }
  function content() {
    switch (tab) {
      case 'Presets':
        return (
          <>
            {sections(['Collection', 'Saved looks'])}
            {section === 0 ? (
              <div className="av-cards av-presets">
                {C.PRESETS.map((cfg, i) => (
                  <button
                    key={i}
                    aria-pressed={i === preset}
                    onClick={() => {
                      setPreset(i);
                      edit(normalize({ ...cfg, name: a.name }));
                    }}
                  >
                    <i
                      style={{
                        backgroundImage:
                          'url("/avatar-v4/preset-' +
                          i +
                          '.webp"),radial-gradient(ellipse at bottom,' +
                          cfg.tone +
                          '66,transparent 82%)',
                      }}
                    />
                    <span>{cfg.name}</span>
                    {i === preset && (
                      <b>
                        <FiCheck />
                      </b>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <button className="av-pill" onClick={s.saveLook}>
                  <FiBookmark /> Save look
                </button>
                <p>Keep up to six looks on this device.</p>
                {s.looks.map((look, i) => (
                  <div key={i} className="av-row">
                    <button onClick={() => edit(look)}>
                      <Avatar config={look} size={48} />
                      {look.name}
                    </button>
                    <button
                      aria-label="Delete look"
                      onClick={async () => {
                        if (await confirmAction('Remove look', 'This saved look will be removed from your device.')) s.remove(i);
                      }}
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                ))}
              </>
            )}
          </>
        );
      case 'Body':
        return (
          <>
            {palette('skin', C.SKIN_TONES, 'Skin tone')}
            {adjust(bodyControls)}
            {options('bodyStyle', BODY_STYLE_LIST, 'Body shape')}
          </>
        );
      case 'Face':
        return (
          <>
            {sections(['Shape', 'Eyes', 'Details', 'Expression'])}
            {section === 0 && (
              <>
                {adjust(faceControls)}
                {options('headShape', C.HEAD_SHAPES, 'Face shape')}
                {options('chinStyle', C.CHIN_STYLES, 'Chin')}
                {options('noseStyle', C.NOSE_STYLES, 'Nose')}
              </>
            )}
            {section === 1 && (
              <>
                {palette('eyesColor', C.EYE_COLORS, 'Eye color')}
                {options('eyeStyle', C.EYE_STYLES, 'Eyes')}
                {options('eyebrowStyle', C.EYEBROW_STYLES, 'Eyebrows')}
                <label>
                  <input
                    type="checkbox"
                    checked={!!a.eyeliner}
                    onChange={(e) => edit({ eyeliner: e.target.checked })}
                  />{' '}
                  Eyeliner
                </label>
              </>
            )}
            {section === 2 && (
              <>
                {palette('lipColor', C.LIP_COLORS, 'Lip color')}
                {options('faceDetail', C.FACE_DETAILS, 'Details')}
                <label>
                  <input
                    type="checkbox"
                    checked={!!a.blushEnabled}
                    onChange={(e) => edit({ blushEnabled: e.target.checked })}
                  />{' '}
                  Blush
                </label>
              </>
            )}
            {section === 3 && options('expression', C.EXPRESSIONS)}
          </>
        );
      case 'Hair':
        return (
          <>
            {palette('hairColor', C.HAIR_COLORS, 'Hair color')}
            <details>
              <summary>Highlights</summary>
              {palette('hairHighlight', [{ color: 'none', label: 'Off' }, ...C.HAIR_COLORS], 'Highlight')}
            </details>
            {options('hairStyle', C.HAIR_STYLES)}
          </>
        );
      case 'Clothing':
        return (
          <>
            {sections(['Tops', 'Bottoms', 'Outfits'])}
            {section !== 1 && palette('outfitColor', C.OUTFIT_COLORS, 'Top color')}
            {section !== 0 && palette('pantsColor', C.PANTS_COLORS, 'Bottom color')}
            {section === 0
              ? options('clothingStyle', C.TOP_STYLES)
              : section === 1
                ? options('pantsStyle', C.BOTTOM_STYLES)
                : options('fullOutfit', [{ id: 'none', label: 'Custom separates' }, ...FULL_OUTFIT_LIST])}
          </>
        );
      case 'Shoes':
        return (
          <>
            {options('shoeStyle', C.SHOE_STYLES)}
            {palette('tone', C.AURA_TONES, 'Trim & accent')}
          </>
        );
      case 'Accessories':
        return (
          <>
            {sections(['Head', 'Jewelry', 'Bags', 'Back'], ['face', 'chest', 'full', 'back'])}
            {section === 0 ? (
              options('accessory', C.ACCESSORIES)
            ) : section === 1 ? (
              <>
                {options('extraAccessory', C.EXTRA_ACCESSORIES, 'Neck')}
                {options('handAccessory', C.HAND_ACCESSORIES, 'Wrist')}
              </>
            ) : section === 2 ? (
              options('bagAccessory', C.BAG_ACCESSORIES)
            ) : (
              options('backGear', C.BACK_GEAR)
            )}
          </>
        );
      case 'Aura':
        return (
          <>
            {palette('tone', C.AURA_TONES, 'Aura & accent')}
            {options('auraEffect', C.AURA_EFFECTS, 'Effect')}
          </>
        );
      case 'Emotes':
        return (
          <>
            <p>Play an emote to set your signature pose. Choose Idle to clear it.</p>
            {options(
              'defaultPose',
              poses.map((id) => ({ id, label: id })),
            )}
          </>
        );
    }
  }
  return (
    <>
      <div className="av-paneltitle">
        <h2>{tab}</h2>
        <button onClick={reset} title={'Reset ' + tab}>
          <FiRotateCcw /> Reset
        </button>
      </div>
      <div className="av-scroll">{content()}</div>
    </>
  );
}
