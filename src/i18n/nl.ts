import type { MessageKey } from './en';

const nl: Record<MessageKey, string> = {
  title: 'Shoppie',
  loading: 'Laden…',
  language: 'Taal voor afbeeldingen',
  share: 'Lijst delen',
  home: 'Startpagina',
  hint: 'Veeg naar rechts als gekocht, naar links om te verwijderen. Houd ingedrukt om te bewerken.',
  emptyStrong: 'Je lijst is leeg.',
  emptyHint: 'Tik op de + knop om je eerste item toe te voegen.',
  clear: 'Leeg de hele lijst',
  addItem: 'Item toevoegen',
  editItem: 'Item bewerken',
  namePlaceholder: 'Item om toe te voegen',
  itemNameMissing: 'Vul alsjeblieft in wat je wilt toevoegen.',
  listNameMissing: 'Geef de lijst alsjeblieft een naam.',
  choosePicture: 'Foto maken of kiezen',
  removePicture: 'Foto verwijderen',
  retry: 'Opnieuw proberen',
  openGoogle: 'Google Afbeeldingen openen',
  pictureSources:
    'Afbeeldingen: Wikipedia en Wikimedia Commons. Productnamen: Open Food Facts (ODbL).',
  cancel: 'Annuleren',
  save: 'Opslaan',
  saveWithoutPicture: 'Opslaan zonder foto',
  preview: 'Voorbeeld van foto',
  confirmClear: 'De hele lijst leegmaken? Dit kan niet ongedaan worden gemaakt.',
  emptyList: 'Lijst leegmaken',
  deleteItem: 'Item verwijderen',
  deleteConfirm: '“{name}” verwijderen?',
  searchPictures: 'Foto’s zoeken…',
  noPictures: 'Geen foto’s gevonden. Probeer een andere naam of voeg je eigen foto toe.',
  tapPicture: 'Tik op een foto om deze bij je item op te slaan.',
  picturesCouldNotLoad:
    'De foto’s konden niet worden geladen. Probeer opnieuw of voeg je eigen foto toe.',
  servicesUnavailable: 'De fotodiensten zijn hier niet bereikbaar. Je kunt het item toch opslaan.',
  offline: 'Je bent offline. Je kunt het item toch opslaan.',
  badPicture: 'Die foto kon niet worden gelezen. Probeer een JPG of PNG.',
  shareTitle: 'Houd deze lijst samen bij',
  sharePointContent:
    'De naam van de lijst en alles wat erin staat worden gedeeld, ook de foto’s. Je andere lijsten blijven privé.',
  sharePointTogether:
    'Dit wordt een gezamenlijke lijst: de ander kan ook items toevoegen, wijzigen en verwijderen. Jullie zien elkaars wijzigingen.',
  sharePointLink:
    'Iedereen met de link kan de lijst openen. Stuur hem dus alleen naar mensen die je vertrouwt.',
  sendLink: 'Link versturen',
  copyLink: 'Link kopiëren',
  shareCopyTitle: 'Stuur een kopie van deze lijst',
  shareCopyNote:
    'Een gezamenlijke lijst maken lukt nu niet. De ander krijgt een kopie van wat nog gekocht moet worden en kan niets toevoegen of verwijderen. Probeer het opnieuw met verbinding om de lijst samen bij te houden.',
  shareReady: 'Link klaar. Tik nogmaals op delen.',
  shareEmpty: 'Voeg een item toe om te kopen voordat je deelt.',
  shareRequiresHostedSite:
    'Open de gehoste Shoppie-pagina om een link te maken die je contact kan openen.',
  shareTooLarge:
    'Deze lijst en de foto’s zijn te groot om als link te delen. Probeer minder items of foto’s.',
  sharePicturesFailed: 'De foto’s konden niet worden voorbereid om te delen. Probeer het opnieuw.',
  invalidSharedList: 'Deze gedeelde lijstlink is ongeldig.',
  sharedSnapshot: 'Gedeelde lijst',
  closeLabel: 'Sluiten',
  sharedItemAria: '{name}{status}. Met spatie markeer je het als gekocht of niet gekocht.',
  sharedProgressLoadFailed:
    'De gekochte status op dit apparaat kon niet worden geladen. Wijzigingen worden mogelijk niet bewaard.',
  sharedProgressSaveFailed: 'De gekochte status kon niet op dit apparaat worden opgeslagen.',
  copyMessage: 'Shoppie-link gekopieerd. Stuur deze naar je contact.',
  shareFailed: 'De lijst kon niet worden gedeeld. Probeer het opnieuw.',
  saveFailed: 'Opslaan mislukt. Maak opslagruimte vrij en probeer opnieuw.',
  openFailed: 'De lijst kon niet worden geopend. Controleer je verbinding en laad opnieuw.',
  suggestedPicture: 'Voorgestelde foto',
  bought: 'gekocht',
  notBought: 'niet gekocht',
  boughtLabel: 'Gekocht',
  notBoughtLabel: 'Niet gekocht',
  deleteLabel: 'Verwijderen',
  itemAria:
    '{name}{status}. Enter om te bewerken, spatie om gekocht te markeren, Delete om te verwijderen.',
  count: '{remaining} van {total} nog te kopen',
  emptyCount: 'Nog niets in de lijst',
  lists: 'Lijsten',
  newList: 'Nieuwe lijst',
  renameList: 'Naam wijzigen',
  deleteList: 'Lijst verwijderen',
  defaultList: 'Boodschappen',
  listName: 'Naam van de lijst',
  listPlaceholder: 'Bijvoorbeeld: Schoonmaak',
  liveOffline: 'Offline: wijzigingen worden later verstuurd',
  joined: 'Je doet mee met deze lijst. Iedereen ziet elkaars wijzigingen.',
  joinFailed:
    'De gedeelde lijst kon niet worden geopend. Controleer je verbinding en probeer het opnieuw.',
  shareAsCopy: 'Gedeeld als kopie: wijzigingen worden niet bijgewerkt.',
  confirmClearLive:
    'Deze lijst leegmaken voor iedereen die hem deelt? Dit kan niet ongedaan worden gemaakt.',
  deleteListConfirm: 'De lijst “{name}” met alles erin verwijderen?',
  deleteLiveConfirm:
    '“{name}” verwijderen? Voor iedereen betekent: de lijst en alle foto’s worden definitief gewist, ook op de andere telefoons.',
  deleteForAll: 'Voor iedereen verwijderen',
  removeHere: 'Alleen van dit apparaat verwijderen',
  deleteListFailed:
    'De lijst kon niet worden verwijderd. Controleer je verbinding en probeer het opnieuw.',
  listDeleted: 'Een gedeelde lijst is voor iedereen verwijderd.',
  sharedListGone: 'Deze gedeelde lijst bestaat niet meer.',
  // The preview of a link in WhatsApp and other apps, see vite.config.ts
  previewTitle: 'Er is een lijst met je gedeeld 🛒',
  previewText: 'Open de lijst, vul hem samen aan en vink af wat je hebt. Geen account nodig.',
};

export default nl;
