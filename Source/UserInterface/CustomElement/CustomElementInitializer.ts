namespace FudgeUserInterface {
  /**
   * A standard checkbox with a label to it
   */
  export class CustomElementInitializer extends CustomElement {
    // @ts-ignore
    private static customElement: void = CustomElement.register("fudge-initializer", CustomElementInitializer);

    public button: HTMLButtonElement;

    public constructor(_attributes: CustomElementAttributes) {
      super(_attributes);

      this.appendLabel();

      const control: HTMLSpanElement = this.appendControl();

      this.button = document.createElement("button");
      this.button.textContent = this.getAttribute("value");
      this.button.title = `Create a new ${this.getAttribute("type")}`;
      this.button.classList.add("fudge-button-transparent");
      if (this.hasAttribute("name")) {
        const name: string = this.getAttribute("name");
        this.button.name = name;
        this.button.textContent = name;
      }

      this.button.addEventListener(EVENT.CLICK, _event => {
        this.button.dispatchEvent(new Event(EVENT.CREATE, { bubbles: true }));
      });

      control.appendChild(this.button);
    }

    /**
     * Retrieves the status of the checkbox as boolean value
     */
    public getMutatorValue(): boolean {
      return null;
    }

    public setMutatorValue(_value: null | undefined): void {
      this.button.innerText = String(_value);
      this.setAttribute("value", String(_value));
    }
  }
}