namespace FudgeUserInterface {
  import ƒ = FudgeCore;

  /**
   * Static class generating UI-domElements from the information found in mutables and mutators
   */
  export class Generator {

    /**
     * Create extendable details for the {@link FudgeCore.Mutator} or the {@link FudgeCore.Mutable}.
     */
    public static createDetailsFromMutable(_mutable: ƒ.Mutable, _name?: string, _mutator?: ƒ.Mutator): Details {
      if (!(_mutable instanceof ƒ.Mutable))
        return null;

      const mutator: ƒ.Mutator = _mutator ?? ƒ.Mutable.getMutator(_mutable);
      const name: string = _name || _mutable.constructor.name;
      const details: Details = new Details(name, _mutable.type);
      details.setContent(Generator.createInterfaceFromMutable(_mutable, mutator));

      Controller.signatures.set(details, Controller.createSignature(mutator)); // TODO: register signatures for details.content as to allow the content to be rebuild

      return details;
    }

    public static createDetailsFromArray(_mutable: Array<unknown>, _name: string, _mutator: ƒ.Mutator, _parentMutable: object, _parentKey: string): DetailsArray {
      if (!Array.isArray(_mutable))
        return null;

      const mutator: ƒ.Mutator = _mutator ?? ƒ.Mutable.getMutator(_mutable);
      const details: DetailsArray = new DetailsArray(_name);
      details.setContent(Generator.createInterfaceFromArray(_mutable, mutator, _parentMutable, _parentKey));

      Controller.signatures.set(details, Controller.createSignature(mutator));

      return details;
    }

    /**
     * Create a div-Elements containing the interface for the {@link FudgeCore.Mutator} or the {@link FudgeCore.Mutable}.
     */
    public static createInterfaceFromMutable(_mutable: object, _mutator?: ƒ.Mutator): HTMLDivElement {
      const mutator: ƒ.Mutator = _mutator ?? ƒ.Mutable.getMutator(_mutable);
      const types: ƒ.MutatorAttributeTypes = ƒ.Mutable.getMutatorTypes(_mutable, mutator);
      const descriptors: ƒ.MetaPropertyDescriptors = ƒ.Metadata.getPropertyDescriptors(_mutable);
      const div: HTMLDivElement = document.createElement("div");

      for (const key in mutator) {
        const element: HTMLElement = Generator.createInterfaceElement(_mutable, mutator, key, types[key], descriptors?.[key]);
        if (!element)
          continue;

        div.appendChild(element);
      }

      return div;
    }

    public static createInterfaceFromArray(_mutable: object, _mutator: ƒ.Mutator, _parentMutable: object, _parentKey: string): HTMLDivElement {
      const mutator: ƒ.Mutator = _mutator ?? ƒ.Mutable.getMutator(_mutable);
      const types: ƒ.MutatorAttributeTypes = ƒ.Mutable.getMutatorTypes(_mutable, mutator);
      const descriptor: ƒ.MetaPropertyDescriptor = ƒ.Metadata.getPropertyDescriptor(_parentMutable, _parentKey)?.valueDescriptor;
      const div: HTMLDivElement = document.createElement("div");

      for (const key in mutator) {
        const element: HTMLElement = Generator.createInterfaceElement(_mutable, mutator, key, types[key], descriptor, _parentMutable, _parentKey);
        if (!element)
          continue;

        div.appendChild(element);
      }
      return div;
    }

    /**
     * Creates a div element containing the (hierarchical) interface for a {@link FudgeCore.Mutator} or {@link FudgeCore.Mutable}. 
     * Keys are expected to be slash-delimited paths e.g. `{ "key/x/y": value }`. 
     * The generated interface displays those paths as a sectioned hierarchy.
     */
    public static createInterfaceFromFlatMutable(_mutable: object): HTMLDivElement {
      const mutator: ƒ.Mutator = ƒ.Mutable.getMutator(_mutable);
      const types: ƒ.MutatorAttributeTypes = ƒ.Mutable.getMutatorTypes(_mutable, mutator);
      const descriptors: ƒ.MetaPropertyDescriptors = ƒ.Metadata.getPropertyDescriptors(_mutable);
      const div: HTMLDivElement = document.createElement("div");

      for (const key in mutator) {
        const element: HTMLElement = Generator.createInterfaceElement(_mutable, mutator, key, types[key], descriptors?.[key]);
        if (!element)
          continue;

        const path: string[] = key.split("/");
        let section: HTMLElement = div;
        for (let i: number = 0; i < path.length - 1; i++) {
          const part: string = path[i];
          let next: HTMLElement = <HTMLElement>section.querySelector(`[section="${part}"]`);
          if (!next) {
            next = document.createElement("details");
            next.setAttribute("section", part);
            const summary: HTMLElement = document.createElement("summary");
            summary.textContent = part;
            next.appendChild(summary);
            const div: HTMLDivElement = document.createElement("div");
            next.appendChild(div);
            section.appendChild(next);
          }
          section = <HTMLElement>next.querySelector("div");
        }

        const name: string = path[path.length - 1];
        if (element instanceof CustomElement || element instanceof Details)
          element.setLabel(name);

        section.appendChild(element);
      }

      return div;
    }

    public static createInterfaceElement(_mutable: object, _mutator: ƒ.Mutator, _key: string, _type: Function | Record<string, unknown>, _descriptor?: ƒ.MetaPropertyDescriptor, _parentMutable?: object, _parentKey?: string): HTMLElement {
      const mutant: unknown = Reflect.get(_mutable, _key);
      const value: unknown = Reflect.get(_mutator, _key);
      const type: Function | Record<string, unknown> = _descriptor?.type ?? _type;
      const typeName: string = typeof type == "function" ? type.name : "Enum";

      let element: CustomElement | Details;

      if (Array.isArray(mutant))
        element = Generator.createDetailsFromArray(mutant, _key, <ƒ.Mutator>value, _parentMutable ?? _mutable, _parentKey ?? _key);

      if (!element)
        element = Generator.createMutatorElement(_key, type, value);

      const creatable: boolean = _descriptor && ƒ.getMetadata(type)?.creatable || _descriptor.kind == "primitive" || _descriptor.kind == "enum" || _descriptor.kind == "collection";

      if (!element) {
        element = Generator.createDetailsFromMutable(<ƒ.Mutable>mutant, _key, <ƒ.Mutator>value);
        if (element &&_descriptor && (_descriptor.getAssignOptions || creatable && _descriptor.getCreateOptions))
          element.setSummary(new CustomElementFilterSelect({ label: _key, value: <string>_type.name, type: typeName }));
      }

      if (!element && _descriptor && (_descriptor.getAssignOptions || creatable && _descriptor.getCreateOptions)) {
        element = new CustomElementFilterSelect({ key: _key, label: _key, type: typeName, value: String(value ?? typeName) });
      }

      if (!element && _descriptor && creatable)
        element = new CustomElementInitializer({ key: _key, label: _key, type: typeName, value: String(value) });

      if (!element)
        element = new CustomElementOutput({ key: _key, label: _key, type: typeName, value: String(value) });

      if (element && _descriptor) {
        element.classList.add("fudge-property");

        const clearable: boolean = mutant != null && _descriptor.clearable;
        const deletable: boolean = !!_parentMutable;
        const revertable: boolean = Reflect.has(_descriptor, "defaultValue");
        const defaultValue: ƒ.CloneableValue = _descriptor.defaultValue;
        const hasCreateOptions: boolean = !!_descriptor.getCreateOptions;
        const hasAssignOptions: boolean = !!_descriptor.getAssignOptions;

        const menu: Menu = Generator.createInterfaceElementMenu(typeName, hasCreateOptions, hasAssignOptions, mutant == null && creatable, clearable, deletable, revertable, defaultValue);
        if (menu.items.length > 0)
          queueMicrotask(() => element.control.appendChild(menu)); // append after possible connectedCallback

        if (revertable) {
          const btnRevert: HTMLButtonElement = document.createElement("button");
          btnRevert.classList.add("fudge-button-transparent", "fudge-button-revert", "fudge-icon-after");
          btnRevert.title = `Revert to default value`;
          btnRevert.name = "Revert";
          btnRevert.hidden = ƒ.equals(mutant, _descriptor.defaultValue);;

          queueMicrotask(() => element.label.appendChild(btnRevert)); // append after possible connectedCallback

          btnRevert.addEventListener(EVENT.CLICK, _event => {
            btnRevert.dispatchEvent(new CustomEvent(EVENT.ASSIGN, { bubbles: true, detail: { value: ƒ.clone(defaultValue) } }));
          });
        }
      }

      return element;
    }

    public static createInterfaceElementMenu(_type: string, _createOptions: boolean, _assignOptions: boolean, _creatable: boolean, _clearable: boolean, _deletable: boolean, _revertable?: boolean, _defaultValue?: ƒ.CloneableValue): Menu {
      const menu: Menu = new Menu("");
      menu.classList.add("fudge-property-menu");
      menu.btnToggle.classList.add("fudge-button-transparent", "fudge-button-more", "fudge-icon-after");

      if (!_createOptions && _creatable) {
        const initializer: CustomElementInitializer = new CustomElementInitializer({ name: "Create" });
        initializer.button.classList.add("fudge-menu-item", "fudge-button-create", "fudge-icon-before");
        initializer.addEventListener(EVENT.CLICK, _event => {
          menu.close();
        });

        menu.addItem(initializer);
      }

      if (_createOptions || _assignOptions) {
        const assign: CustomElementFilterSelect = new CustomElementFilterSelect({ name: "Assign" });
        assign.button.classList.add("fudge-menu-item", "fudge-button-assign", "fudge-icon-before");
        assign.addEventListener(EVENT.CHANGE, () => {
          menu.close();
        });
        menu.addItem(assign);
      }

      if (_clearable) {
        const btnClear: HTMLButtonElement = document.createElement("button");
        btnClear.classList.add("fudge-menu-item", "fudge-button-clear", "fudge-icon-before");
        btnClear.innerText = "Clear";
        btnClear.name = "Clear";
        btnClear.title = `Set to <undefined>`;
        menu.addItem(btnClear);

        btnClear.addEventListener(EVENT.CLICK, _event => {
          btnClear.dispatchEvent(new CustomEvent(EVENT.ASSIGN, { bubbles: true, detail: { value: undefined } }));
          menu.close();
        });
      }

      if (_deletable) {
        const btnDelete: HTMLButtonElement = document.createElement("button");
        btnDelete.classList.add("fudge-menu-item", "fudge-button-delete", "fudge-icon-before");
        btnDelete.innerText = "Delete";
        btnDelete.name = "Delete";
        btnDelete.title = `Remove element`;
        menu.addItem(btnDelete);

        btnDelete.addEventListener(EVENT.CLICK, _event => {
          btnDelete.dispatchEvent(new Event(EVENT.DELETE, { bubbles: true }));
          menu.close();
        });
      }

      menu.addEventListener(EVENT.CHANGE, _event => {
        menu.close();
      });

      return menu;
    }

    /**
     * Create a div-Element containing the interface for the [[FudgeCore.Mutator]] 
     * Does not support nested mutators!
     */
    public static createInterfaceFromMutator(_mutator: ƒ.Mutator): HTMLDivElement {
      let div: HTMLDivElement = document.createElement("div");
      for (let key in _mutator) {
        let value: unknown = _mutator[key];
        if (value instanceof Object) {
          let details: Details = new Details(key, "Details");
          details.setContent(Generator.createInterfaceFromMutator(value));
          div.appendChild(details);
        } else
          div.appendChild(this.createMutatorElement(key, value.constructor, value));
      }

      return div;
    }

    /**
     * Create a specific CustomElement for the given data. Returns undefined if no element is {@link CustomElement.register registered} for the given type.
     */
    public static createMutatorElement(_key: string, _type: Function | object, _value: unknown): CustomElement | undefined {
      let element: CustomElement;
      let elementType: new (..._args: ConstructorParameters<typeof CustomElement>) => CustomElement;
      const type: string = typeof _type == "function" ? _type.name : "Enum";

      if (_value == null)
        return null;

      try {
        if (typeof _type == "function") {
          elementType = CustomElement.get(_type);
          if (elementType)
            element = new elementType({ key: _key, label: _key, type: type, value: _value?.toString() });
        } else if (typeof _type == "object") {
          elementType = CustomElement.get(Object);
          element = new elementType({ key: _key, label: _key, type: type, value: _value?.toString() }, _type);
        }
      } catch (_error) {
        ƒ.Debug.fudge(_error);
      }

      return element;
    }

    public static createOptionGroupElement(_label: string, _options?: Iterable<string>): HTMLOptGroupElement {
      const group: HTMLOptGroupElement = document.createElement("optgroup");
      group.label = _label;

      if (_options)
        for (const key of _options)
          group.appendChild(Generator.createOptionElement(key, key));

      return group;
    }

    public static createOptionElement(_label: string, _value: string): HTMLOptionElement {
      const option: HTMLOptionElement = document.createElement("option");
      option.label = _label;
      option.value = _value;
      return option;
    }
  }
}