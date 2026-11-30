namespace FudgeUserInterface {
  /**
   * A standard text output field with a label to it.
   */
  export class CustomElementOutput extends CustomElement {
    public output: HTMLOutputElement;

    public get value(): string {
      return this.output?.value ?? "";
    }

    public set value(_value: string) {
      if (!this.output)
        return;

      this.setAttribute("value", _value);
      this.output.value = _value;
    }

    /**
     * Creates the content of the element when connected the first time
     */
    public connectedCallback(): void {
      if (this.initialized)
        return;
      this.initialized = true;

      this.appendLabel();

      let control: HTMLSpanElement = this.appendControl();

      if (!this.hasAttribute("value"))
        return;

      this.output = document.createElement("output");
      this.output.id = CustomElement.nextId;
      this.output.value = this.getAttribute("value");

      control.appendChild(this.output);
    }

    /**
     * Retrieves the content of the input element
     */
    public getMutatorValue(): null {
      return null;
    }

    /**
     * Sets the content of the input element
     */
    public setMutatorValue(_value: unknown): void {
      this.value = String(_value);
    }
  }

  CustomElement.register("fudge-output", CustomElementOutput);
}