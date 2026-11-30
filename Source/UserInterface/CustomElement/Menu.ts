namespace FudgeUserInterface {

  export class Menu extends HTMLDivElement {
    public btnToggle: HTMLButtonElement;
    public list: HTMLMenuElement;

    public constructor(_title: string, ..._items: HTMLElement[]) {
      super();
      this.classList.add("fudge-menu-container");

      this.btnToggle = document.createElement("button");
      this.btnToggle.classList.add("fudge-menu-toggle");
      this.btnToggle.innerText = _title;

      this.list = document.createElement("menu");
      this.list.classList.add("fudge-menu-list");
      this.list.popover = "auto";

      this.btnToggle.popoverTargetElement = this.list;

      if (_items.length > 0)
        this.setItems(..._items);

      this.append(this.btnToggle, this.list);
    }

    public get items(): HTMLCollection {
      return this.list.children;
    }

    public setItems(..._items: HTMLElement[]): void {
      this.list.innerHTML = "";

      for (const item of _items) 
        this.addItem(item);
    }

    public addItem(_item: HTMLElement): void {
      this.list.appendChild(_item);
    }

    public close(): void {
      this.list.hidePopover();
    }
  }

  customElements.define("fudge-menu", Menu, { extends: "div" });
}
