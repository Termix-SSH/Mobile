import { useState } from "react";
import { View } from "react-native";
import { XIcon } from "@/ui/icons";
import { Button, Field, Input } from "@/ui";
import { t as tr } from "@/i18n";

/** Splits typed text on commas and spaces into new tags. */
export function addTags(current: string[], typed: string): string[] {
  const next = [...current];
  for (const part of typed.split(/[,\s]+/)) {
    const tag = part.trim();
    if (tag && !next.includes(tag)) next.push(tag);
  }
  return next;
}

export function TagsField({
  tags,
  onChange,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const commit = () => {
    if (!draft.trim()) return;
    onChange(addTags(tags, draft));
    setDraft("");
  };
  return (
    <Field
      label={tr("hosts.editor.tagsField.tags")}
      hint={tr("hosts.editor.tagsField.typeATagAndPress")}
    >
      {tags.length > 0 ? (
        <View className="flex-row flex-wrap gap-2">
          {tags.map((tag) => (
            <Button
              key={tag}
              variant="normal"
              size="sm"
              icon={<XIcon />}
              onPress={() => onChange(tags.filter((t) => t !== tag))}
              accessibilityLabel={tr("hosts.editor.tagsField.removeTag", {
                tag,
              })}
            >
              {tag}
            </Button>
          ))}
        </View>
      ) : null}
      <Input
        value={draft}
        onChangeText={(v) => {
          if (/[,\s]$/.test(v)) {
            onChange(addTags(tags, v));
            setDraft("");
          } else {
            setDraft(v);
          }
        }}
        onSubmitEditing={commit}
        onBlur={commit}
        submitBehavior="submit"
        returnKeyType="done"
        placeholder={tr("hosts.editor.tagsField.webProd")}
        autoCapitalize="none"
        autoCorrect={false}
      />
    </Field>
  );
}
