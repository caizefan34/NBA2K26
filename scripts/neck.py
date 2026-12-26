"""A common, watertight boundary for the independently rigged head and torso."""
import numpy as np

CUT = .619
PIVOT = np.array([0., .788, .033])

def upper_reference(base, groups, target):
    v = base.copy()
    for name,value in [('african-male-young',.54),('caucasian-male-young',.46),
                       ('universal-male-young-maxmuscle-averageweight',.98)]:
        v += target('macrodetails/'+name) * value
    shoulder = v[np.unique(groups["joint-l-shoulder"])].mean(0)
    return (v-[0,shoulder[1],shoulder[2]])*[.1155,.111,.114]+[0,.514,.008]

def face_mask(reference, faces):
    return reference[faces,1].max(axis=1)>CUT
