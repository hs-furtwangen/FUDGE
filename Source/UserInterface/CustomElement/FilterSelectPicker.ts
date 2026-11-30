namespace FudgeUserInterface {
  import ƒ = FudgeCore;

  export class FilterSelectPicker extends HTMLElement {
    public input: HTMLInputElement;
    public options: HTMLMenuElement;

    readonly #selectedOptions: HTMLOptionElement[] = [];
    readonly #observer: MutationObserver;

    public constructor(_placeholder?: string) {
      super();

      this.#observer = new MutationObserver((_mutations) => {
        for (const mutation of _mutations) {
          for (const node of mutation.addedNodes) {
            if (!(node instanceof HTMLElement))
              return;

            const options: HTMLOptionElement[] = [];
            if (node instanceof HTMLOptionElement)
              options.push(node);

            options.push(...node.querySelectorAll("option"));

            for (const option of options)
              option.tabIndex = 0;
          }
        }
      });

      this.#observer.observe(this, {
        childList: true,
        subtree: true
      });

      this.addEventListener(EVENT.KEY_DOWN, this.hndKey);

      this.input = document.createElement("input");
      this.input.placeholder = (_placeholder ?? "Filter");
      this.input.spellcheck = false;
      this.input.autocomplete = "off";
      this.input.size = 1;
      this.input.addEventListener(EVENT.FOCUS, this.hndFocus);
      this.input.addEventListener(EVENT.INPUT, this.hndInput);
      this.input.addEventListener(EVENT.CHANGE, this.stopEvent);
      
      this.options = document.createElement("menu");
      this.options.addEventListener(EVENT.CLICK, this.hndClick);
      this.options.addEventListener(EVENT.POINTER_DOWN, this.stopEvent);

      this.append(this.input, this.options);

      this.update();
    }

    public get value(): string {
      return this.input.value;
    }

    public set value(_value: string) {
      this.input.value = _value;
    }

    public get selectedOptions(): readonly HTMLOptionElement[] {
      return this.#selectedOptions;
    }

    public update(): void {
      const value: string = this.value.toLocaleLowerCase();
      for (const option of this.querySelectorAll("option"))
        option.hidden = !(value == "" || option.value.toLocaleLowerCase().includes(value));
      for (const optgroup of this.querySelectorAll("optgroup"))
        optgroup.hidden = Array.from(optgroup.querySelectorAll("option")).every(_option => _option.hidden);
    }

    public clear(): void {
      this.options.innerHTML = "";
    }

    private hndFocus = (_event: FocusEvent): void => {
      this.update();
    };

    private hndInput = (_event: Event): void => {
      _event.stopPropagation();
      this.update();
    };

    private hndKey(_event: KeyboardEvent): void {
      _event.stopPropagation();
      switch (_event.code) {
        case ƒ.KEYBOARD_CODE.ARROW_DOWN:
        case ƒ.KEYBOARD_CODE.ARROW_UP:
          const elements: HTMLElement[] = Array.from<HTMLElement>(this.querySelectorAll('option:not([hidden]), input'));
          const next: HTMLElement = elements[(elements.indexOf(<HTMLElement>_event.target) + (_event.code == ƒ.KEYBOARD_CODE.ARROW_DOWN ? 1 : -1 + elements.length)) % elements.length];
          next.focus();

          _event.preventDefault();
          break;
        case ƒ.KEYBOARD_CODE.ENTER:
        case ƒ.KEYBOARD_CODE.SPACE:
          if (_event.target instanceof HTMLOptionElement)
            this.select(_event.target);
          break;
      }
    };

    private stopEvent = (_event: Event): void => {
      _event.preventDefault();
      _event.stopPropagation();
    };

    private hndClick = (_event: Event): void => {
      _event.preventDefault();
      _event.stopPropagation();
      if (!(_event.target instanceof HTMLOptionElement)) 
        return;

      this.select(_event.target);
    };

    private select(_option: HTMLOptionElement): void {
      this.#selectedOptions.length = 0;
      this.#selectedOptions[0] = _option;
      this.input.value = _option.value;
      this.update();
      this.dispatchEvent(new Event(EVENT.CHANGE, { bubbles: true }));
    }
  }

  customElements.define("fudge-filterselect-picker", FilterSelectPicker);
}