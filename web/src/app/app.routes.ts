import { Routes } from '@angular/router';

/** A page that saves by itself: the next one reads the database, so the last change must be in it first. */
interface SavingPage {
  canLeave(): Promise<boolean>;
}
const canDeactivate = [(page: SavingPage) => page.canLeave()];

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },
  {
    path: 'trash',
    loadComponent: () => import('./features/trash/trash').then((m) => m.TrashPage),
  },
  {
    path: 'new',
    loadComponent: () => import('./features/universe/universe').then((m) => m.UniversePage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/universe',
    loadComponent: () => import('./features/universe/universe').then((m) => m.UniversePage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/players',
    loadComponent: () => import('./features/players/players').then((m) => m.PlayersPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id',
    loadComponent: () => import('./features/campaign/campaign').then((m) => m.CampaignPage),
  },
  {
    path: 'campaigns/:id/people',
    loadComponent: () => import('./features/people/people').then((m) => m.PeoplePage),
  },
  {
    path: 'campaigns/:id/maps',
    loadComponent: () => import('./features/maps/maps').then((m) => m.MapsPage),
  },
  {
    path: 'campaigns/:id/settings',
    loadComponent: () => import('./features/universe/universe').then((m) => m.UniversePage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/loot',
    loadComponent: () => import('./features/loot/loot').then((m) => m.LootPage),
  },
  {
    path: 'campaigns/:id/loot/items',
    loadComponent: () => import('./features/items/loot-items').then((m) => m.LootItemsPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/shops/new',
    loadComponent: () => import('./features/shops/shop-form').then((m) => m.ShopFormPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/shops/:shopId',
    loadComponent: () => import('./features/shops/shop').then((m) => m.ShopPage),
  },
  {
    path: 'campaigns/:id/shops/:shopId/change',
    loadComponent: () => import('./features/shops/shop-form').then((m) => m.ShopFormPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/rest/:rest',
    loadComponent: () => import('./features/rest/rest').then((m) => m.RestPage),
  },
  {
    path: 'campaigns/:id/story',
    loadComponent: () => import('./features/story/story').then((m) => m.StoryPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/chapters/:chapterId',
    loadComponent: () => import('./features/story/chapter').then((m) => m.ChapterPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/chapters/:chapterId/last-time',
    loadComponent: () => import('./features/story/last-time').then((m) => m.LastTimePage),
  },
  {
    path: 'campaigns/:id/heroes/:heroId',
    loadComponent: () => import('./features/hero/sheet/sheet').then((m) => m.SheetPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/heroes/:heroId/copy',
    loadComponent: () => import('./features/hero/copy/copy').then((m) => m.CopyPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/heroes/:heroId/spells',
    loadComponent: () => import('./features/hero/spells/spells').then((m) => m.SpellsPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/heroes/:heroId/choices/:part',
    loadComponent: () => import('./features/choices/choices').then((m) => m.ChoicesPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/choices',
    loadComponent: () => import('./features/choices/own').then((m) => m.OwnPage),
  },
  {
    path: 'campaigns/:id/choices/new/:kind',
    loadComponent: () => import('./features/choices/invent').then((m) => m.InventPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/choices/:choiceId',
    loadComponent: () => import('./features/choices/invent').then((m) => m.InventPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/heroes/:heroId/icon',
    loadComponent: () => import('./features/hero/icon/icon').then((m) => m.IconPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/foes/new',
    loadComponent: () => import('./features/foes/new-foe').then((m) => m.NewFoePage),
  },
  {
    path: 'campaigns/:id/foes/:heroId',
    data: { side: 'foe' },
    loadComponent: () => import('./features/hero/foe/foe').then((m) => m.FoePage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/foes/:heroId/spells',
    data: { side: 'foe' },
    loadComponent: () => import('./features/hero/spells/spells').then((m) => m.SpellsPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/foes/:heroId/choices/spells',
    data: { side: 'foe', part: 'spells' },
    loadComponent: () => import('./features/choices/choices').then((m) => m.ChoicesPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/foes/:heroId/icon',
    data: { side: 'foe' },
    loadComponent: () => import('./features/hero/icon/icon').then((m) => m.IconPage),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/maps/new',
    loadComponent: () => import('./features/new-map/new-map').then((m) => m.NewMapPage),
  },
  {
    path: 'campaigns/:id/maps/:mapId',
    loadComponent: () => import('./features/map-editor/map-editor').then((m) => m.MapEditor),
    canDeactivate,
  },
  {
    path: 'campaigns/:id/maps/:mapId/fight',
    loadComponent: () => import('./features/fight/fight').then((m) => m.FightPage),
    canDeactivate,
  },
  {
    path: 'table/:mapId',
    loadComponent: () => import('./features/table/table').then((m) => m.TablePage),
  },
  { path: '**', redirectTo: '' },
];
