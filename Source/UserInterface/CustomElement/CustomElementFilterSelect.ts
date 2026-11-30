namespace FudgeUserInterface {

  export class CustomElementFilterSelect extends CustomElement {
    public button: HTMLButtonElement;
    public buttonText: HTMLSpanElement;
    public picker: FilterSelectPicker;

    public constructor(_attributes: CustomElementAttributes) {
      super(_attributes);

      this.appendLabel();

      let control: HTMLSpanElement = this.appendControl();

      this.button = document.createElement("button");
      this.button.title = `Type: ${this.getAttribute("type")}`;
      this.button.appendChild(this.buttonText = document.createElement("span"));
      control.appendChild(this.button);

      this.picker = new FilterSelectPicker();
      this.picker.addEventListener(EVENT.TOGGLE, this.hndToggle);
      this.picker.addEventListener(EVENT.CHANGE, this.hndChange);
      this.picker.popover = "auto";

      control.appendChild(this.picker);

      this.button.popoverTargetElement = this.picker;

      if (this.hasAttribute("name"))
        this.name = this.getAttribute("name");

      if (this.hasAttribute("value"))
        this.value = this.getAttribute("value");
    }

    public get value(): string {
      return this.button.value;
    }

    public set value(_value: string) {
      this.setAttribute("value", _value);
      this.button.value = _value;

      if (!this.name)
        this.buttonText.textContent = _value;
    }

    public get name(): string {
      return this.button.name;
    }

    public set name(_name: string) {
      this.setAttribute("name", _name);
      this.button.name = _name;
      this.buttonText.textContent = _name;
    }

    public get options(): HTMLMenuElement {
      return this.picker.options;
    }

    public get selectedOptions(): readonly HTMLOptionElement[] {
      return this.picker.selectedOptions;
    }

    public getMutatorValue(): string {
      return this.value;
    }

    public setMutatorValue(_value: { name?: string }): void {
      if (_value == null)
        this.value = String(_value);
      else
        this.value = _value.name ?? _value.constructor.name;
    }

    public clear(): void {
      this.picker.clear();
    }

    protected hndToggle = (_event: ToggleEvent): void => {
      _event.stopPropagation();
      this.dispatchEvent(new ToggleEvent(EVENT.TOGGLE, { bubbles: true, newState: _event.newState, oldState: _event.oldState }));

      if (_event.newState != "open")
        return;

      this.picker.value = "";
      this.picker.input.focus();
    };

    protected hndChange = async (_event: Event): Promise<void> => {
      _event.stopPropagation();
      this.picker.hidePopover();

      if (this.value == this.picker.value)
        return;

      this.value = this.picker.value;
      this.dispatchEvent(new Event(EVENT.CHANGE, { bubbles: true }));
    };
  }

  CustomElement.register("fudge-filterselect", CustomElementFilterSelect);
}