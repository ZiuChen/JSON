interface XmlNodeLike {
  nodeType: number;
  nodeName: string;
  nodeValue: string;
  attributes: { length: number; item: (index: number) => { nodeName: string; nodeValue: string } };
  childNodes: { length: number; item: (index: number) => XmlNodeLike } & XmlNodeLike[];
  hasChildNodes: () => boolean;
}

type XmlValue = string | Record<string, unknown>;

function xmlToJson(node: XmlNodeLike): XmlValue {
  if (node.nodeType === 3) return node.nodeValue.trim();

  let result: Record<string, unknown> | undefined;
  if (node.nodeType === 1 && node.attributes.length > 0) {
    result = {};
    for (let i = 0; i < node.attributes.length; i++) {
      const attribute = node.attributes.item(i);
      result["@" + attribute.nodeName] = attribute.nodeValue;
    }
  }

  if (node.hasChildNodes()) {
    if (node.childNodes.length === 1 && node.childNodes[0].nodeType === 3) {
      if (result) {
        const text = node.childNodes[0].nodeValue.trim();
        if (text) result[node.childNodes[0].nodeName] = text;
        return result;
      }
      return node.childNodes[0].nodeValue.trim();
    }

    result ||= {};
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = node.childNodes.item(i) as XmlNodeLike;
      if (child.nodeType !== 1) continue;
      const name = child.nodeName;
      if (result[name] === undefined) {
        result[name] = xmlToJson(child);
      } else {
        if (!Array.isArray(result[name])) result[name] = [result[name]];
        (result[name] as unknown[]).push(xmlToJson(child));
      }
    }
  }

  return result as XmlValue;
}

export function xmlStringToJsonString(xml: string): string {
  let document: Document | null = null;
  try {
    document = new DOMParser().parseFromString(xml, "text/xml");
  } catch {
    return xml;
  }
  try {
    return JSON.stringify(xmlToJson(document as unknown as XmlNodeLike), null, 4);
  } catch {
    return xml;
  }
}

function toXml(value: unknown, name: string): string {
  let xml = "";
  if (value instanceof Array) {
    for (let i = 0; i < value.length; i++) xml += toXml(value[i], name);
  } else if (typeof value === "object" && value !== null) {
    let hasChildren = false;
    xml += "<" + name;
    for (const key in value as Record<string, unknown>) {
      if (key.charAt(0) === "@") {
        xml +=
          " " +
          key.slice(1).replace(/\//g, "-") +
          '="' +
          String((value as Record<string, unknown>)[key]) +
          '"';
      } else {
        hasChildren = true;
      }
    }
    xml += hasChildren ? ">" : "/>";
    if (hasChildren) {
      for (const key in value as Record<string, unknown>) {
        const child = (value as Record<string, unknown>)[key];
        if (key === "#text") xml += String(child);
        else if (key === "#cdata") xml += "<![CDATA[" + String(child) + "]]>";
        else if (key.charAt(0) !== "@") xml += toXml(child, key);
      }
      xml += "</" + name + ">";
    }
  } else {
    xml += "<" + name + ">" + String(value) + "</" + name + ">";
  }
  return xml;
}

const PRETTY_PRINT_STYLESHEET = [
  '<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform">',
  '  <xsl:strip-space elements="*"/>',
  '  <xsl:template match="para[content-style][not(text())]">',
  '    <xsl:value-of select="normalize-space(.)"/>',
  "  </xsl:template>",
  '  <xsl:template match="node()|@*">',
  '    <xsl:copy><xsl:apply-templates select="node()|@*"/></xsl:copy>',
  "  </xsl:template>",
  '  <xsl:output indent="yes"/>',
  "</xsl:stylesheet>",
].join("\n");

export function jsonObjToXml(value: unknown): string {
  if (typeof value !== "object" || value === null) return "<root>" + String(value) + "</root>";

  let xml = "";
  if (Array.isArray(value)) {
    xml = `<root>${toXml(value, "element")}</root>`;
  } else {
    const keys = Object.keys(value);
    if (keys.length === 0) {
      xml = "<root></root>";
    } else if (keys.length === 1) {
      const only = (value as Record<string, unknown>)[keys[0]];
      xml = Array.isArray(only) ? `<root>${toXml(only, keys[0])}</root>` : toXml(only, keys[0]);
    } else {
      xml = "<root>";
      for (const key in value as Record<string, unknown>) {
        xml += toXml((value as Record<string, unknown>)[key], key);
      }
      xml += "</root>";
    }
  }

  let document = new DOMParser().parseFromString(xml, "application/xml");
  if (document.querySelector("parsererror")) {
    document = new DOMParser().parseFromString(`<root>${xml}</root>`, "application/xml");
  }

  const stylesheet = new DOMParser().parseFromString(PRETTY_PRINT_STYLESHEET, "application/xml");
  const processor = new XSLTProcessor();
  processor.importStylesheet(stylesheet);
  const transformed = processor.transformToDocument(document);
  return new XMLSerializer().serializeToString(transformed);
}
