"""A small DOM built on html.parser, enough for the site tests to query the pages."""
from html.parser import HTMLParser
from pathlib import Path

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}


class Node:
    def __init__(self, tag, attrs=None, parent=None):
        self.tag = tag
        self.attrs = attrs or {}
        self.parent = parent
        self.children = []  # Node or str

    def elements(self):
        return [c for c in self.children if isinstance(c, Node)]

    def text(self):
        """Descendant text, whitespace collapsed; script/style skipped unless called on one."""
        parts = []

        def walk(node):
            for c in node.children:
                if isinstance(c, str):
                    parts.append(c)
                elif c.tag not in ("script", "style"):
                    walk(c)

        walk(self)
        return " ".join("".join(parts).split())

    def __repr__(self):
        return f"<{self.tag} {self.attrs}>"


class _Builder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("#document")
        self.current = self.root

    def handle_starttag(self, tag, attrs):
        node = Node(tag, {k: ("" if v is None else v) for k, v in attrs}, self.current)
        self.current.children.append(node)
        if tag not in VOID:
            self.current = node

    def handle_endtag(self, tag):
        node = self.current
        while node.tag != tag and node.parent is not None:
            node = node.parent
        if node.tag == tag:
            self.current = node.parent

    def handle_data(self, data):
        self.current.children.append(data)


def parse_html(path: Path) -> Node:
    builder = _Builder()
    builder.feed(Path(path).read_text(encoding="utf-8"))
    builder.close()
    return builder.root


def shape(node):
    """A node as plain data, to compare the same part of two pages: whitespace collapsed, blank text left out."""
    children = [" ".join(c.split()) if isinstance(c, str) else shape(c) for c in node.children]
    return (node.tag, node.attrs, [c for c in children if c])


def find_all(node, tag=None, cls=None, id=None):
    """Descendants of node in document order, filtered by tag, one class token and/or id."""
    found = []

    def walk(n):
        for c in n.elements():
            if ((tag is None or c.tag == tag)
                    and (cls is None or cls in c.attrs.get("class", "").split())
                    and (id is None or c.attrs.get("id") == id)):
                found.append(c)
            walk(c)

    walk(node)
    return found
