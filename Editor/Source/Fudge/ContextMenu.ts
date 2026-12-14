namespace Fudge {
  // import ƒui = FudgeUserInterface;
  import ƒ = FudgeCore;

  export type ContextMenuCallback = (menuItem: Electron.MenuItem, window: (Electron.BaseWindow) | (undefined), event: Electron.KeyboardEvent) => void;

  type Subclass<T> = {
    subclasses?: T[];
    name: string;
  } & Function;

  export class ContextMenu {
    public static appendCopyPaste(_menu: Electron.Menu): void {
      _menu.append(new remote.MenuItem({ role: "copy" }));
      _menu.append(new remote.MenuItem({ role: "cut" }));
      _menu.append(new remote.MenuItem({ role: "paste" }));
    }


    public static getSubclassMenu<T extends Subclass<T>>(_id: CONTEXTMENU, _class: T, _callback: ContextMenuCallback): Electron.Menu {
      const menu: Electron.Menu = new remote.Menu();
      const options: T[] = _class.subclasses ?? ƒ.ClassRegistry.filterSubclasses(_class, ƒ.Metadata.isSelectable);

      for (let iSubclass in options) {
        let subclass: T = options[iSubclass];
        let item: Electron.MenuItem = new remote.MenuItem(
          {
            label: subclass.name,
            id: String(_id),
            click: _callback,
            // @ts-ignore
            iSubclass: parseInt(iSubclass)
          }
        );
        // //@ts-ignore
        // item.overrideProperty("iSubclass", iSubclass);
        menu.append(item);
      }
      return menu;
    }

    public static getSubclassIndex(_item: Electron.MenuItem): number {
      return Reflect.get(_item, "iSubclass");
    }
  }
}