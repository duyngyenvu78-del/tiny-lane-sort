// Sổ Tay Phố Nhỏ: 9 trang cho 9 tiệm; món lần đầu làm ra sẽ bật sáng và có thưởng để nhận ngay.
import { useState } from 'react';
import { albumReward, CHAIN_MAX, itemKey, SHOPS } from '../game/mergeChains';
import type { Album, ItemKey } from '../game/mergeTypes';
import { useI18n, type TKey } from '../i18n';
import { itemUrl } from '../render/itemArt';
import { Modal } from '../ui/Modal';
import { IconLock } from './Icons';

const chainItems = (chain: (typeof SHOPS)[number]['main']) => Array.from({ length: CHAIN_MAX[chain] }, (_, i) => itemKey(chain, i + 1));
/** trang 4–9: các tiệm của Tòa 2 và 3, chưa mở */
const SOON = ['drinkbar', 'snacks', 'rooftop', 'beach', 'workshop', 'keepsake'] as const;
const PAGES = SHOPS.length + SOON.length;
const ALL: ItemKey[] = SHOPS.flatMap((s) => [...chainItems(s.main), ...chainItems(s.side)]);

export const unclaimed = (album: Album) => album.found.filter((id) => !album.claimed.includes(id));

export function DiscoveryAlbumModal({ album, onClaim, onClose }: { album: Album; onClaim(id: ItemKey): void; onClose(): void }) {
  const { t, formatNumber } = useI18n();
  const fresh = unclaimed(album);
  // mở sổ là tới ngay trang đang có thưởng
  const [page, setPage] = useState(() => Math.max(0, SHOPS.findIndex((s) => fresh.some((id) => [...chainItems(s.main), ...chainItems(s.side)].includes(id)))));
  const percent = Math.floor((ALL.filter((id) => album.found.includes(id)).length / ALL.length) * 100);
  const shop = SHOPS[page];

  const entry = (id: ItemKey) => {
    const found = album.found.includes(id);
    const waiting = found && !album.claimed.includes(id);
    const r = albumReward(id);
    return (
      <button key={id} className={`album-item ${found ? 'found' : ''} ${waiting ? 'waiting' : ''}`} data-item={id} disabled={!waiting} onClick={() => onClaim(id)}>
        <img src={itemUrl(id)} alt="" />
        <small>{found ? t(`item.${id}` as TKey) : '?'}</small>
        {waiting && (
          <em>
            +{formatNumber(r.coins)}🪙 +{formatNumber(r.energy)}⚡
          </em>
        )}
      </button>
    );
  };

  return (
    <Modal title={t('album.title')} onClose={onClose}>
      <div className="album">
        <div className="album-progress">
          <span>
            <i style={{ width: `${percent}%` }} />
          </span>
          <b>{t('album.progress', { n: percent })}</b>
        </div>
        <nav className="album-tabs">
          {Array.from({ length: PAGES }, (_, i) => (
            <button key={i} className={`${i === page ? 'on' : ''} ${i >= SHOPS.length ? 'soon-tab' : ''}`} aria-pressed={i === page} onClick={() => setPage(i)}>
              {formatNumber(i + 1)}
              {SHOPS[i] && fresh.some((id) => [...chainItems(SHOPS[i].main), ...chainItems(SHOPS[i].side)].includes(id)) && <i className="new-dot" />}
            </button>
          ))}
        </nav>
        <h3>{t(`floor.${shop ? shop.key : SOON[page - SHOPS.length]}`)}</h3>
        {shop ? (
          <>
            <div className="album-grid">{chainItems(shop.main).map(entry)}</div>
            <div className="album-grid">{chainItems(shop.side).map(entry)}</div>
            <p className="note">{t('album.hint')}</p>
          </>
        ) : (
          <p className="soon">
            <IconLock /> {t('map.soon')}
          </p>
        )}
      </div>
    </Modal>
  );
}
