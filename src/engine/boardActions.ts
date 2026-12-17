import { markObjective } from './legendStories';
import { branchNet, directors, industries, office, products, rival, tender } from './companies';
import type { CharacterState as Life, GameCatalog } from './types';
import type { World } from './livingWorld';
import { liveMarkets } from './regions';

export type Proposal = { kind: number; name: string; port: string; term: 1 | 3; price: number };
type Add = (
  group: string,
  id: string,
  label: string,
  hint: string,
  apply: () => string,
  opts: { age: number; cost?: number; trait?: number; ap?: number; once?: string; reason?: string },
) => void;
export const cash = (n: number) => n.toLocaleString() + ' cr';

export function companies(
  s: Life,
  c: GameCatalog,
  w: World,
  add: Add,
  demand: number,
  proposal?: Proposal,
) {
  for (const f of w.firms) {
    const k = f.kind,
      group = industries[k],
      b = (f.board ??= office(s, c, f));
    const extra = proposal?.kind === k;
    const recovery = { age: 17, ap: 0 };
    const act = { age: 17, once: 'firm' + k };
    const remove = () => {
      w.firms = w.firms.filter((v) => v !== f);
    };
    if (b.losses >= 2) {
      if (extra) {
        add(
          group,
          'rescue',
          'Recapitalize',
          'Keep all sites, staff and contracts. Settle the strike.',
          () => {
            b.losses = 0;
            f.crisis = false;
            return b.name + ' resumed trading.';
          },
          { ...recovery, cost: 1200 + 300 * f.staff },
        );
        add(
          group,
          'rebuild',
          'Restructure',
          'Keep products and headquarters. Give up other sites, executives, staff and contracts.',
          () => {
            b.losses = 0;
            f.crisis = false;
            f.sites = 1;
            f.staff = 1;
            b.branches = [];
            b.acquired = [];
            delete b.chief;
            delete b.contract;
            return b.name + ' reopened with a single employee.';
          },
          recovery,
        );
        add(
          group,
          'liquidate',
          'Declare bankruptcy',
          'Close the company permanently. Creditors claim the assets.',
          () => {
            remove();
            return b.name + ' closed in bankruptcy.';
          },
          recovery,
        );
      }
      continue;
    }
    if (f.crisis) {
      add(
        group,
        'settle' + k,
        'Settle the strike',
        'Pay staff and protect outstanding orders.',
        () => {
          f.crisis = false;
          return b.name + ' staff agreed to return.';
        },
        { ...recovery, cost: 600 * f.staff, trait: 0 },
      );
      if (extra && !b.cooperative)
        add(
          group,
          'partners',
          'Offer employee ownership',
          'End the strike. Staff receive 15% of future profits and block hostile bids.',
          () => {
            f.crisis = false;
            b.cooperative = true;
            return b.name + ' staff returned as co-owners.';
          },
          recovery,
        );
      continue;
    }
    if (b.offer) {
      const bid = b.offer;
      if (extra) {
        add(
          group,
          'defend',
          'Buy back shares',
          'Keep control of the whole company.',
          () => {
            delete b.offer;
            return b.name + ' defeated the bid.';
          },
          { ...recovery, cost: Math.ceil(bid.value * 0.2) },
        );
        add(
          group,
          'share',
          'Employee ownership',
          'Staff receive 15% of future profits and block all hostile bids.',
          () => {
            delete b.offer;
            b.cooperative = true;
            return b.name + ' is now employee backed.';
          },
          recovery,
        );
        add(
          group,
          'sell',
          'Accept ' + cash(bid.value),
          'Sell this company and all its holdings to ' + bid.name + '.',
          () => {
            remove();
            s.credits += bid.value;
            return bid.name + ' purchased ' + b.name + ' for ' + cash(bid.value) + '.';
          },
          recovery,
        );
      }
      continue;
    }
    if (f.staff < 8)
      add(
        group,
        'hire' + k,
        'Hire staff',
        'Add one employee. Raise output and the tender ceiling.',
        () => {
          f.staff++;
          return b.name + ' now employs ' + f.staff + '.';
        },
        { ...act, cost: 600 },
      );
    if (f.product < 4)
      add(
        group,
        'design' + k,
        'Develop ' + products[k] + ' Mk ' + (f.product + 1),
        'Increase sales across all sites.',
        () => {
          f.product++;
          return b.name + ' launched ' + products[k] + ' Mk ' + f.product + '.';
        },
        { ...act, cost: 2200, trait: 2 },
      );
    if (f.sites < 4) {
      const target = rival(f);
      add(
        group,
        'merge' + k,
        'Acquire ' + target,
        'Gain one production site. Expansion attracts hostile bids.',
        () => {
          f.sites++;
          b.acquired.push(target);
          return b.name + ' acquired ' + target + '.';
        },
        { ...act, cost: 9000 * f.sites, trait: 1 },
      );
    }
    if (!extra) continue;
    const name = proposal.name.trim().slice(0, 36);
    if (name && name !== b.name)
      add(
        group,
        'rename',
        'Save company name',
        '',
        () => {
          b.name = name;
          return 'Registered ' + name + '.';
        },
        {
          ...recovery,
          once: 'name' + k,
          reason: w.firms.some((v) => v !== f && v.board?.name.toLowerCase() === name.toLowerCase())
            ? 'Name already taken'
            : '',
        },
      );
    const executive = { age: 17, once: 'chief' + k };
    directors.forEach((d, i) => {
      if (i === b.chief) return;
      add(
        group,
        'chief' + i,
        (b.chief == null ? 'Hire ' : 'Replace with ') + d.name,
        d.job + ' · ' + d.benefit + ' · ' + cash(d.pay) + '/yr',
        () => {
          b.chief = i;
          return d.name + ' joined ' + b.name + '.';
        },
        { ...executive, cost: 1100 },
      );
    });
    if (b.chief != null)
      add(
        group,
        'dismiss',
        'Release executive',
        'Remove their salary and bonuses.',
        () => {
          delete b.chief;
          return b.name + ' ended the executive contract.';
        },
        executive,
      );
    if (!b.contract) {
      const { price, term } = proposal;
      const deal = tender(s, f, b, term);
      if (
        (term === 1 || term === 3) &&
        Number.isInteger(price) &&
        price % 100 === 0 &&
        price >= 800 &&
        price <= deal.limit
      )
        add(
          group,
          'sign',
          'Sign for ' + cash(price) + '/yr',
          deal.task + ' · ' + term + ' yr',
          () => {
            s.legends = markObjective(s,'press').legends;
            b.contract = {
              price,
              task: deal.task,
              remaining: term,
              penalty: price <= deal.waivedAt ? 0 : price / 2,
            };
            return b.name + ' secured a government order for ' + cash(price) + ' per year.';
          },
          { age: 17, once: 'order' + k },
        );
    }
    const region = liveMarkets(s, c).regions.find((r) => r.port === proposal.port);
    const p = region && c.planets.find((v) => v.id === region.port);
    if (
      p &&
      region &&
      b.branches.length < 3 &&
      region.name !== b.hq.region &&
      !b.branches.some((x) => x.region === region.name)
    ) {
      const branch = { id: p.id, name: p.name, region: region.name };
      add(
        group,
        'branch',
        'Open on ' + p.name,
        'Current net ' +
          cash(branchNet(s, branch, demand)) +
          '/yr. Docks improve returns. Hostile bids become possible.',
        () => {
          b.branches.push(branch);
          return b.name + ' opened a subsidiary on ' + p.name + '.';
        },
        { ...act, cost: 3600 - 200 * region.docks },
      );
    }
    if (!b.trust)
      add(
        group,
        'trust',
        'Set up a family trust',
        'Keep this company in the family even if the will is contested.',
        () => {
          b.trust = true;
          return b.name + ' is protected by a family trust.';
        },
        { age: 17, cost: 2500 },
      );
  }
  industries.forEach((title, k) => {
    if (w.firms.some((v) => v.kind === k)) return;
    add(
      'Start a business',
      'firm' + k,
      title,
      'One employee and one site',
      () => {
        const f = { kind: k, staff: 1, product: 0, sites: 1, crisis: false, lastProfit: 0 };
        const board = office(s, c, f);
        w.firms.push({ ...f, board });
        return title + ' opens on ' + board.hq.name + '.';
      },
      { age: 18, cost: 2500 + k * 500, trait: 1, once: 'launch' + k },
    );
  });
}
