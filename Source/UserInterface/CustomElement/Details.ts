namespace FudgeUserInterface {
  import ƒ = FudgeCore;

  export class Details extends HTMLDetailsElement {
    public summary: HTMLElement;
    public content: HTMLDivElement;

    public constructor(_key: string, _type: string) {
      super();
      // TODO: check if this should be removed after changing animation structure to look more like a mutator
      this.setAttribute("key", _key);
      this.setAttribute("label", _key);
      this.setAttribute("type", _type);
      this.open = true;

      this.summary = document.createElement("summary");
      this.summary.appendChild(new CustomElementOutput({ label: _key, type: _key }));
      this.appendChild(this.summary);

      this.content = document.createElement("div");
      this.appendChild(this.content);

      this.tabIndex = 0;
      this.addEventListener(EVENT.KEY_DOWN, this.hndKey);
      this.addEventListener(EVENT.FOCUS_NEXT, this.hndFocus);
      this.addEventListener(EVENT.FOCUS_PREVIOUS, this.hndFocus);
      this.addEventListener(EVENT.FOCUS_SET, this.hndFocus);
      this.addEventListener(EVENT.TOGGLE, this.hndToggle);
    }

    public get label(): HTMLSpanElement {
      return this.summary.querySelector(".fudge-label");
    }


    public get control(): HTMLSpanElement {
      return this.summary.querySelector(".fudge-control");
    }

    public setSummary(_summary: HTMLElement): void {
      this.summary.replaceChildren(_summary);
    }

    public setContent(_content: HTMLDivElement): void {
      this.replaceChild(_content, this.content);
      this.content = _content;
    }

    public setLabel(_label: string): void {
      this.label.textContent = _label;
      this.setAttribute("label", _label);
    }

    public expand(_expand: boolean): void {
      this.open = _expand;
    }

    private hndToggle = (_event: Event): void => {
      if (_event.target == this)
        this.dispatchEvent(new Event(this.open ? EVENT.EXPAND : EVENT.COLLAPSE, { bubbles: true }));
    };

    private hndFocus = (_event: Event): void => {
      switch (_event.type) {
        case EVENT.FOCUS_NEXT:
          let next: HTMLElement = <HTMLElement>this.nextElementSibling;
          if (next && next.tabIndex > -1) {
            next.focus();
            _event.stopPropagation();
          }
          break;
        case EVENT.FOCUS_PREVIOUS:
          let previous: HTMLElement = <HTMLElement>this.previousElementSibling;
          if (previous && previous.tabIndex > -1) {
            let sets: NodeListOf<HTMLDetailsElement> = previous.querySelectorAll("details");
            let i: number = sets.length;
            if (i)
              do { // focus the last visible set
                sets[--i].focus();
              } while (!sets[i].offsetParent);
            else
              previous.focus();


            _event.stopPropagation();
          }
          break;
        case EVENT.FOCUS_SET:
          if (_event.target != this) {
            this.focus();
            _event.stopPropagation();
          }
          break;
      }
    };

    private hndKey = (_event: KeyboardEvent): void => {
      let passEvent: boolean = false;
      // let target: HTMLElement = <HTMLElement>_event.target;

      switch (_event.code) {
        case ƒ.KEYBOARD_CODE.DELETE:
          passEvent = true;
          break;
        case ƒ.KEYBOARD_CODE.ARROW_RIGHT:
          if (!this.open) {
            this.open = true;
            break;
          }
        case ƒ.KEYBOARD_CODE.ARROW_DOWN:
          let next: HTMLElement = this;
          if (this.open)
            next = this.querySelector("details");
          else
            do {
              next = <HTMLElement>next.nextElementSibling;
            } while (next && next.tabIndex > -1);

          if (next)
            next.focus();
          // next.dispatchEvent(new KeyboardEvent(EVENT_TREE.FOCUS_NEXT, { bubbles: true, shiftKey: _event.shiftKey, ctrlKey: _event.ctrlKey }));
          else
            this.dispatchEvent(new KeyboardEvent(EVENT.FOCUS_NEXT, { bubbles: true, shiftKey: _event.shiftKey, ctrlKey: _event.ctrlKey }));
          break;
        case ƒ.KEYBOARD_CODE.ARROW_LEFT:
          if (this.open) {
            this.open = false;
            break;
          }
        case ƒ.KEYBOARD_CODE.ARROW_UP:
          let previous: HTMLElement = this;
          do {
            previous = <HTMLElement>previous.previousElementSibling;
          } while (previous && !(previous instanceof Details));

          if (previous)
            if ((<Details>previous).open)
              this.dispatchEvent(new KeyboardEvent(EVENT.FOCUS_PREVIOUS, { bubbles: true, shiftKey: _event.shiftKey, ctrlKey: _event.ctrlKey }));
            else
              previous.focus();
          else
            this.parentElement.dispatchEvent(new KeyboardEvent(EVENT.FOCUS_SET, { bubbles: true, shiftKey: _event.shiftKey, ctrlKey: _event.ctrlKey }));
          break;
      }

      if (!passEvent)
        _event.stopPropagation();
    };
  }

  customElements.define("ui-details", Details, { extends: "details" });
}
